/**
 * The boat traffic (life.md 8.3, 8.4): who is on the water near the player, and how they move. DOM-free, no three.js.
 *
 * Every boat keeps to its lane (lanes.js, laid by the fairway survey): it never steers aside, so a wall, a pier or
 * the vault of a bridge cannot be hit. What a boat decides is how fast it goes:
 *
 * - **Claims.** A boat claims the water under its hull and ahead of it as far as it needs to stop. It goes on only
 *   into water nobody has claimed. Claims never overlap, so no two boats ever touch, whatever they do.
 * - **Gates.** A stretch too narrow for two is taken by one direction at a time; the others wait at its mouth, the
 *   longest waiting first, and a few boats go through together when there is a queue at both ends.
 * - **Calls.** At a landing the boat leaves the lane for the berth beside the pontoon, lies there while people get
 *   off and on, and goes back. At the piers of the Fontanka others wait their turn, rafted side by side at the wall.
 *
 * How many there are follows the table of life.md 8.3 for every waterway by itself: boats appear and go away only out
 * of the player's sight.
 *
 * ```js
 * const sim = new BoatSim({ lanes, landings, calls, links, km, water, seed });
 * sim.update(dt, { hours, doy, weather, wind, px, pz, py, fx, fz, radius, density, rate, warm });
 * sim.boats;           // Boat[]
 * ```
 */
import { TYPES, WATER, waterClass, CANAL_LIVERIES, BOAT_NAMES, NAMES_METEOR, NAMES_CARGO } from './types.js';
import { Rng, hashFloat } from '../../core/rng.js';
import { boatsPerKm, flotillaFactor, flotillaHours, occupancy, inSeason, meteorTimes, catamaranTimes, jetFactor, supFactor, CONVOYS, convoyTimes, hourFactor } from './schedule.js';
import { drawOpening, drawSpan } from '../../world/bridges/schedule.js';
import { wakeExtent, wakeLevel } from '../../world/water/wakeSpan.js';
import { laneOf } from './links.js';

/** What a boat is doing. */
export const MODE = Object.freeze({
  RUN: 0, // under way on its lane (or waiting on it)
  MOORED: 1, // at a landing, people going off and on
  SLIDE: 2, // moving sideways into a raft or out of it
  STATION: 3, // holding station before the bridge at night
  ASTERN: 4, // backing out of its station
  RAFT: 5, // waiting its turn in a raft
});

/** Water kept between the claims of two boats, on top of their beams, metres (each keeps half of it). */
const MARGIN = 0.6;
/** Where a boat stops before a gate: its bow this far from the narrow part, metres. */
const HOLD = 2.5;
/** Boats of one direction that may pass a gate while others wait on the far side. */
const PLATOON = 3;
/** Narrows from this length on take no more than that at once, metres. */
const LONG_GATE = 150;
/** Seconds between two looks of a boat at the water ahead. */
const LOOK = 0.2;
/** Circles of a claim at most. */
const CIRCLES = 48;

/** Points of the starboard side of a hull that may touch a pontoon: parts of half its length and of half its beam. */
const SIDE = [-1, 0.92, -0.8, 1, 0, 1, 0.5, 1, 0.8, 0.72, 1, 0.12];

const _p = { x: 0, z: 0, hx: 0, hz: 0 };
const _a = { x: 0, z: 0, hx: 0, hz: 0 };
const _b = { x: 0, z: 0, hx: 0, hz: 0 };
const _c = { x: 0, z: 0, hx: 0, hz: 0 };

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * @typedef {Object} Boat
 * @property {number} id @property {import('./types.js').VesselType} t
 * @property {Object|null} r its route (lanes.js makeLanes) @property {import('./lanes.js').Lane} lane what it follows now
 * @property {number} s metres along the lane @property {number} v m/s over the water
 * @property {number} x @property {number} y @property {number} z @property {number} hx @property {number} hz
 * @property {number} yaw @property {number} pitch @property {number} roll @property {number} lift rise on the foils, m
 * @property {number} mode MODE @property {Object|null} call where it is going to lie or lies
 * @property {Object} look see batch.js BoatLook @property {number} inst renderer instance (-1 none)
 * @property {boolean} ridden the player is aboard
 */

export class BoatSim {
  /**
   * @param {Object} o
   * @param {Object<string, Object>} o.lanes makeLanes result
   * @param {Object[]} [o.landings] @param {Object<string, Object[]>} [o.calls]
   * @param {Object} [o.links] stations of the flotilla and the pier of the hydrofoils (links.js buildLinks)
   * @param {{name: Uint8Array|number[], names: string[], x: Float32Array, z: Float32Array, river: boolean[]}} [o.km]
   *   a point for every 25 m of every waterway (for the number of boats per km)
   * @param {{heightAt?: Function, addWake?: Function, wakeTrail?: Function, wakeReach?: Function, isWater?: Function}} [o.water]
   * @param {number} [o.seed]
   */
  constructor(o) {
    this.lanes = o.lanes;
    this.routes = Object.values(o.lanes).filter((r) => r.weight > 0 && r.types.length);
    this.landings = o.landings || [];
    this.calls = o.calls || {};
    this.water = o.water || {};
    /** the boat whose waves are drawn just now, and the point of its way `d` metres behind its bow (water/kelvin.js) */
    this._trailing = null;
    this._behind = (d, out) => {
      const b = this._trailing;
      const s = b.s + b.t.length * 0.46 - d;
      if (!b.lane.closed && !b.back && s < 0) return false;
      this._at(b, s, _c);
      out.x = _c.x;
      out.z = _c.z;
      return true;
    };
    this.km = o.km || null;
    this.rng = new Rng(o.seed ?? 1);
    this.seed = o.seed ?? 1;
    /** @type {Boat[]} */
    this.boats = [];
    this.nextId = 1;
    this.time = 0;
    /** landings that must have a boat now (the player stands there) */
    this.service = new Set();
    this.onAdd = null;
    this.onRemove = null;
    this.stats = { stalls: 0, removed: 0, spawned: 0, passes: 0, calls: 0 };
    /** boats wanted per waterway, and there now (boats) */
    this.target = {};
    this.have = {};
    this.kmNear = {};
    this._kmAt = { x: 1e9, z: 1e9, r: 0 };
    this._spawnT = 0;
    this._raftT = 20;
    this._jetT = 25;
    this.landings.forEach((l) => {
      l.reserved = 0;
      l.kept = 0;
      l.people = 0.35;
      l.slots = l.raft.map(() => 0);
    });
    let gates = 0;
    for (const r of Object.values(o.lanes)) for (const g of r.lane.gates) gates = Math.max(gates, g.gate + 1);
    this.gates = Array.from({ length: gates }, () => ({ dir: 0, inside: 0, streak: 0, wait: [0, 0], cap: Infinity }));
    // a long one (the Winter Canal) takes a few at a time (life.md 8.3)
    for (const r of Object.values(o.lanes)) for (const g of r.lane.gates) if (r.lane.ahead(g.s0, g.s1) > LONG_GATE) this.gates[g.gate].cap = PLATOON;
    this._index();
    this._links(o.links || null);
    this._convoys = CONVOYS.filter((c) => o.lanes[c.lane]);
    this._bigLanes = ['convoy-up', 'convoy-down'].map((id) => o.lanes[id] && o.lanes[id].lane);
    /** hours of the ships of each convoy, worked out once a day */
    this._convoyDays = {};
    this.convoyNear = false;
    this._nevaLane = o.lanes.neva ? o.lanes.neva.lane : null;
    /** 1..0: how freely the river traffic spreads over the lane (the flotilla needs the room) */
    this.loose = 1;
  }

  /** Per route: which stretches run on which water, where each call is. */
  _index() {
    /** waterway -> [{ r, i }] lane points where a boat can appear */
    this.places = {};
    /** the same within the radius about the player */
    this.near = {};
    for (const r of this.routes) {
      const L = r.lane;
      for (let i = 0; i < L.n; i += 4) {
        const n = L.names[L.name[i]];
        (this.places[n] || (this.places[n] = [])).push(r, i);
        this.near[n] = this.near[n] || [];
      }
    }
    /** Names of the waterways, and whose turn it is to get a boat (see `_populate`). */
    this.waters = Object.keys(this.places);
    this._turn = 0;
  }

  /** The ways from the river to the stations of the flotilla, and from the pier of the hydrofoils (links.js). */
  _links(links) {
    this.stations = [];
    this.leaving = [];
    /** the services with a pier of their own: hydrofoils, catamarans */
    this.ferries = [];
    if (!links) return;
    for (const id in links.zones || {}) if (this.lanes[id]) this.lanes[id].lane.zones = links.zones[id];
    if (this.lanes.neva) {
      links.stations.forEach((st, k) => {
        if (!st.link) return;
        const e = { ...st, k, boat: 0, link: laneOf(st.link), exit: st.exit && { ...st.exit, lane: laneOf(st.exit.way) } };
        this.stations.push(e);
      });
      // the ranks fill from the bridge outwards, evenly over the river; they empty from the river side
      this.stations.sort((a, b) => a.rank - b.rank || hashFloat(a.k, 3) - hashFloat(b.k, 3));
      this.leaving = this.stations.slice().sort((a, b) => b.rank - a.rank || a.aside - b.aside);
    }
    const out = this.lanes.meteor;
    const back = this.lanes['meteor-back'];
    for (const [t, times, l] of [[TYPES.meteor, meteorTimes, links], [TYPES.catamaran, catamaranTimes, links.second]]) {
      if (!out || !l || !l.pier || !l.out) continue;
      this.ferries.push({
        t,
        times,
        now: {},
        pier: l.pier,
        out: { lane: laneOf(l.out.way), to: out, at: l.out.at },
        in: l.back && back ? { lane: laneOf(l.back.way), from: back, at: l.back.at } : null,
        left: -1,
        came: -1,
      });
    }
  }

  /* --------------------------------------------------------------------------------------------- update */

  /**
   * @param {number} dt seconds
   * @param {Object} q
   * @param {number} q.hours @param {number} q.doy @param {number} [q.weather] @param {number} [q.wind]
   * @param {number} q.px @param {number} q.pz the player @param {number} [q.eye] height of the eye over the water, m
   * @param {number} [q.fx] @param {number} [q.fz] where the player looks
   * @param {number} q.radius @param {number} [q.density] @param {number} [q.rate] game seconds per second
   * @param {boolean} [q.warm] fill the water at once (after a jump in place or time)
   */
  update(dt, q) {
    this.q = q;
    this.time += dt;
    this._count(q);
    if (q.warm) {
      for (const b of this.boats) if (!b.ridden) b.dead = true;
      for (let i = this.boats.length - 1; i >= 0; i--) if (this.boats[i].dead) this._remove(i);
    }
    // the big ships first, the others keep out of their way
    this._convoy(dt, q);
    this._flotilla(dt, q);
    if (q.warm) this._warm(q);
    this._populate(dt, q);
    for (const f of this.ferries) this._ferry(f, q);
    this._rafts(dt, q);
    if (dt > 0) {
      // long steps in slices, so that nobody jumps
      const m = Math.max(1, Math.ceil(dt / 0.26));
      for (let k = 0; k < m; k++) this._move(dt / m, q);
      this._float(dt, q);
    } else if (q.warm) this._float(0, q);
    for (let i = this.boats.length - 1; i >= 0; i--) if (this.boats[i].dead) this._remove(i);
  }

  /** Drop everything (another season, another city). */
  clear() {
    for (const b of this.boats) b.dead = !b.ridden;
    for (let i = this.boats.length - 1; i >= 0; i--) if (this.boats[i].dead) this._remove(i);
  }

  /* ------------------------------------------------------------------------------------- how many boats */

  /** Km of every waterway within the radius, the boats wanted there, and the boats there now. */
  _count(q) {
    const K = this.km;
    if (K && (Math.hypot(q.px - this._kmAt.x, q.pz - this._kmAt.z) > 40 || this._kmAt.r !== q.radius)) {
      this._kmAt.x = q.px;
      this._kmAt.z = q.pz;
      this._kmAt.r = q.radius;
      for (const n in this.kmNear) this.kmNear[n] = 0;
      const r2 = q.radius * q.radius;
      for (let i = 0; i < K.x.length; i++) {
        const dx = K.x[i] - q.px;
        const dz = K.z[i] - q.pz;
        if (dx * dx + dz * dz < r2) this.kmNear[K.names[K.name[i]]] = (this.kmNear[K.names[K.name[i]]] || 0) + 0.025;
      }
      // the points of the lanes within reach, where a boat can appear
      for (const n in this.places) {
        const P = this.places[n];
        const N = this.near[n];
        N.length = 0;
        for (let k = 0; k < P.length; k += 2) {
          const L = P[k].lane;
          const i = P[k + 1];
          const dx = L.x[i] - q.px;
          const dz = L.z[i] - q.pz;
          if (dx * dx + dz * dz < r2) N.push(P[k], i);
        }
      }
    }
    const density = q.density ?? 1;
    const night = flotillaFactor(q.hours, q.doy);
    for (const n in this.places) {
      const river = K ? K.river[K.names.indexOf(n)] : false;
      let t = boatsPerKm(n, river, q) * density * (this.kmNear[n] || 0);
      // while the flotilla stands before the bridge the river is theirs
      if (river && night > 0.02) t *= 1 - 0.85 * Math.min(1, night * 3);
      this.target[n] = t;
      this.have[n] = 0;
    }
    const sup = supFactor(q.hours, q.doy) * density;
    this.supWanted = sup > 0 && (q.wind || 0) < 7 && (q.weather ?? 1) > 0.7 ? Math.round(sup * 2) : 0;
    this.jetsWanted = density > 0 ? jetFactor(q.hours, q.doy, q.weather ?? 1, q.wind || 0) * Math.min(1, density) : 0;
    this.sups = 0;
    this.jets = 0;
    for (const b of this.boats) {
      if (b.sup) b.t.sup ? this.sups++ : this.jets++;
      if (b.dead || b.extra || (b.mode !== MODE.RUN && b.mode !== MODE.MOORED)) continue;
      const w = b.lane.nameAt(b.s);
      b.on = w;
      if (this.have[w] !== undefined) this.have[w]++;
    }
  }

  /** Fill the water at once. */
  _warm(q) {
    for (const n in this.have) this.have[n] = 0;
    for (const l of this.landings) this._fillRaft(l, q);
    // each waterway to its own number: the fraction decides by the hour whether there is one more
    for (let round = 0; round < 60; round++) {
      let done = true;
      for (const n in this.target) {
        const t = Math.floor(this.target[n] + hashFloat(Math.floor(q.hours * 2), n.length + 11));
        if (this.have[n] >= t) continue;
        for (let k = 0; k < 14; k++) {
          const b = this._spawn(n, q, true);
          if (!b) continue;
          this.have[n]++;
          done = false;
          break;
        }
      }
      if (done) break;
    }
    // some are at a landing just now
    for (const l of this.landings) {
      if (Math.hypot(l.x - q.px, l.z - q.pz) > q.radius || l.reserved || this.rng.next() > 0.45 * Math.min(1, hourFactor(q.hours) * 1.3)) continue;
      this._berthNow(l, q);
    }
  }

  /** Bring the number of boats of every waterway to what it should be, out of sight. */
  _populate(dt, q) {
    this._spawnT -= dt;
    const gone = q.radius * 1.1;
    for (const b of this.boats) {
      if (b.ridden || b.extra || b.dead) continue;
      const d = Math.hypot(b.x - q.px, b.z - q.pz);
      if (d > gone) {
        b.dead = true;
        continue;
      }
      if (b.sup && !(b.t.sup ? this.supWanted : this.jetsWanted)) b.leave = true;
      if ((b.leave || (b.mode === MODE.RUN && b.wait > 240)) && (this._hidden(b.x, b.z, q, d) || (d > 700 && (q.hours < 5 || q.hours > 23)))) b.dead = true;
    }
    if (this._spawnT > 0) return;
    this._spawnT = 0.7;
    // Waterways take turns: one that cannot be filled just now (open water all in view, where a boat may only
    // come in from the rim) must not keep the others waiting.
    let tries = 0;
    const names = this.waters;
    for (let k = 0; k < names.length; k++) {
      const n = names[(this._turn + k) % names.length];
      const d = this.target[n] - this.have[n];
      if (d > 0.55 && tries < 3) {
        tries++;
        let done = this._spawn(n, q, false);
        if (!done) done = this._spawn(n, q, false);
        if (done || tries === 3) {
          this._turn = (this._turn + k + 1) % names.length;
          tries = 3;
        }
      } else if (d < -1.2) {
        for (const b of this.boats) {
          if (b.on !== n || b.mode !== MODE.RUN || b.ridden || b.extra || b.call || b.dead || b.sup) continue;
          if (!this._hidden(b.x, b.z, q, Math.hypot(b.x - q.px, b.z - q.pz))) continue;
          b.dead = true;
          break;
        }
      }
    }
    if (this.sups < this.supWanted && this.supWanted) this._supGroup(q);
    this._jetT -= dt > 0 ? 0.7 : 0;
    if (this.jetsWanted && !this.jets && this._jetT <= 0) this._jetGroup(q);
  }

  /** Is a place out of the player's sight? Far off, behind, or with houses between. */
  _hidden(x, z, q, d) {
    const eye = q.eye ?? 5;
    if (d > q.radius * 0.85) return true;
    if (d < 70) return false;
    if (q.fx !== undefined && ((x - q.px) * q.fx + (z - q.pz) * q.fz) / d < 0.1 && d > 160) return true;
    if (eye > 26 || !this.water.isWater) return false;
    // houses stand along the water: enough dry ground on the line of sight hides a boat
    const n = Math.floor(d / 12);
    let dry = 0;
    for (let i = 2; i < n; i++) {
      const t = i / n;
      if (this.water.isWater(q.px + (x - q.px) * t, q.pz + (z - q.pz) * t)) dry = Math.max(0, dry - 2);
      else if (++dry >= 6) return true;
    }
    return false;
  }

  /**
   * One boat under way somewhere on a waterway.
   * @returns {Boat|null}
   */
  _spawn(name, q, warm) {
    const P = this.near[name];
    if (!P || !P.length) return null;
    const rng = this.rng;
    // a place on this water, by the weight of the routes that pass it
    let r = null;
    let i = 0;
    for (let k = 0; k < 24; k++) {
      const a = Math.floor(rng.next() * (P.length / 2)) * 2;
      const L = P[a].lane;
      const j = P[a + 1];
      const d = Math.hypot(L.x[j] - q.px, L.z[j] - q.pz);
      if (d > q.radius || rng.next() > P[a].weight) continue;
      if (!warm && (d < 90 || !this._hidden(L.x[j], L.z[j], q, d))) continue;
      // from the rim a boat comes in, it does not go away at once
      if (!warm && d > q.radius * 0.8 && P[a].lane.hx && (q.px - L.x[j]) * L.hx[j] + (q.pz - L.z[j]) * L.hz[j] < 0) continue;
      r = P[a];
      i = j;
      break;
    }
    if (!r) return null;
    const night = q.hours >= 23 || q.hours < 6;
    const w = r.types.map((t, k) => (night && TYPES[t].small ? 0 : r.weights[k]));
    if (!w.some((v) => v > 0)) return null;
    const t = TYPES[r.types[rng.weighted(w)]];
    return this._place(t, r, r.lane, (i + rng.next()) * r.lane.step, q);
  }

  /** Put a boat on a lane if the water there is free. @returns {Boat|null} */
  _place(t, r, lane, s, q, opts = {}) {
    s = lane.wrap(s);
    const L = t.length;
    if (!lane.closed && (s < L || s > lane.length - L)) return null;
    const passes = [];
    for (const g of lane.gates) {
      const a = lane.delta(g.s0 - HOLD - L / 2 - 14, s);
      const len = lane.ahead(g.s0, g.s1) + L + 2 * HOLD + 28;
      if (a < 0 || a > len) continue;
      const G = this.gates[g.gate];
      if (G.dir && G.dir !== g.dir) return null;
      // nobody appears in the narrows while others wait for them to clear
      if (!q.warm && G.wait[g.dir > 0 ? 1 : 0] > 0) return null;
      passes.push(g);
    }
    // whoever is in the narrows must be able to go on into those right behind them (see `_ask`)
    for (let k = 0; k < passes.length; k++) {
      for (const o of lane.gates) {
        if (o.inner || passes.includes(o) || lane.ahead(passes[k].s1, o.s0) >= L + 2 * HOLD + 3) continue;
        const G = this.gates[o.gate];
        if (G.dir && G.dir !== o.dir) return null;
        passes.push(o);
      }
    }
    const b = this._make(t, r, lane, s, q);
    Object.assign(b, opts);
    if (this.convoyNear && !b.convoy) {
      for (const z of lane.zones) {
        const o = lane.delta(z.s0, s);
        if (o > -L && o < z.s1 - z.s0 + L / 2 && !this._zoneFree(b, z, z.s1 - z.s0 - o + L)) return null;
      }
    }
    this._pose(b);
    if (!this._clear(b, 3)) return null;
    for (const g of passes) this._take(b, g);
    b.v = b.vt = opts.v ?? this._cruise(b) * 0.9;
    this._claim(b, 1e9);
    // it is under way already: free water as far as its first look ahead (without it, it would start from rest)
    b.room = this._freeAhead(b, b.v * LOOK * 1.5);
    this._add(b);
    if (b.r && !b.extra && this.rng.next() < 0.6) this._nextCall(b, false);
    return b;
  }

  _make(t, r, lane, s, q) {
    const id = this.nextId++;
    const rng = new Rng(Math.floor(hashFloat(id, this.seed) * 1e9) + 1);
    const look = lookFor(t, rng);
    const occ = Math.min(1, occupancy(q.hours, q.doy, q.weather ?? 1) * (0.75 + 0.5 * rng.next()));
    look.occupancy = t.sup ? 1 : occ;
    // circles close enough together to cover the sides
    const count = Math.max(1, Math.ceil((t.length - t.beam * 0.76) / (t.beam * 0.5)) + 1);
    return {
      id, t, r, lane, s, look, occ,
      v: 0, vt: 0, room: 0, next: rng.next() * LOOK, x: 0, y: -2.6, z: 0, hx: 1, hz: 0, yaw: 0, pitch: 0, roll: 0, lift: 0, turn: 0,
      mode: MODE.RUN, call: null, ease: null, ferry: null, slide: 0, timer: 0, wait: 0, over: 0,
      // slow boats keep right of the lane, fast ones left (rivers only)
      side: t.ferry ? 0 : clamp((TYPES.launch.speed[2] - t.speed[2]) * 0.12 + rng.range(-0.55, 0.55), -1, 1),
      pace: rng.range(0.9, 1.06),
      passes: [], asked: null, link: null, station: null, convoy: null,
      hull: new Float32Array(2 * count), count,
      claim: new Float32Array(2 * CIRCLES), claimN: 0, cr: t.beam / 2 + Math.max(MARGIN / 2, t.beam * 0.075),
      bx: 0, bz: 0, br: 0,
      crowd: 0, off: 0, for: 0, hold: 0, slideDir: 1, joint: null, back: null, left: 0, atPier: false, inbound: false, convoyKey: '',
      inst: -1, ridden: false, dead: false, extra: false, leave: false, sup: 0, on: '',
      horn: 0, wakeAt: 0, way: rng.range(0, 10), phase: rng.range(0, 6.28),
    };
  }

  _add(b) {
    this.boats.push(b);
    this.stats.spawned++;
    if (this.onAdd) this.onAdd(b);
  }

  _remove(i) {
    const b = this.boats[i];
    for (const g of b.passes) this._drop(g);
    b.passes.length = 0;
    this._freeCall(b);
    if (b.station) b.station.boat = 0;
    this.boats[i] = this.boats[this.boats.length - 1];
    this.boats.pop();
    this.stats.removed++;
    if (this.onRemove) this.onRemove(b);
  }

  /** Is the water where a boat would lie (or all it claims: `whole`) free, with some metres to spare? */
  _clear(b, spare, whole = false) {
    const mine = whole ? b.claim : b.hull;
    const m = whole ? b.claimN : b.count;
    for (const o of this.boats) {
      if (o === b || o.dead) continue;
      const dx = o.x - b.x;
      const dz = o.z - b.z;
      const far = (o.t.length + b.t.length) / 2 + (whole ? 170 : 90);
      if (dx * dx + dz * dz > far * far) continue;
      const r = o.cr + b.cr + spare;
      const list = o.claimN ? o.claim : o.hull;
      const n = o.claimN || o.count;
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < m; k++) {
          const ex = list[2 * i] - mine[2 * k];
          const ez = list[2 * i + 1] - mine[2 * k + 1];
          if (ex * ex + ez * ez < r * r) return false;
        }
      }
      for (let i = 0; i < o.count; i++) {
        for (let k = 0; k < m; k++) {
          const ex = o.hull[2 * i] - mine[2 * k];
          const ez = o.hull[2 * i + 1] - mine[2 * k + 1];
          if (ex * ex + ez * ez < r * r) return false;
        }
      }
    }
    return true;
  }

  /* ----------------------------------------------------------------------------------- where a boat is */

  /** Point of a boat's way at `s` metres of its lane: the lane, or the line of the berth it is making for. */
  _at(b, s, out) {
    const L = b.lane;
    const j = b.joint;
    if (j) {
      const o = L.delta(j.s, s);
      if (o > 0 && o < 500) return j.lane.at(j.at + o, 0, out);
    }
    const e = b.back;
    if (e) {
      const o = L.delta(e.at, s);
      // (the place it has taken abreast of the new way since then fades out along the old one, or the stern would jump)
      if (o < 0 && o > -60) return e.lane.at(e.lane.wrap(e.s + o), b.side * L.value(L.spread, e.at) * smooth(1 + o / 60) * (L === this._nevaLane ? this.loose : 1), out);
    }
    const k = b.link ? 0 : b.side * L.value(L.spread, s) * (L === this._nevaLane ? this.loose : 1);
    L.at(s, k, out);
    const c = b.call;
    if (c && b.mode !== MODE.SLIDE && !c.raft) {
      const o = L.delta(c.s, s);
      const w = smooth(1 - Math.abs(o) / (o < 0 ? c.reach : c.reachOut));
      if (w > 0) {
        const lx = c.x - c.hz * -c.off(b) + c.hx * o;
        const lz = c.z + c.hx * -c.off(b) + c.hz * o;
        out.x += (lx - out.x) * w;
        out.z += (lz - out.z) * w;
        const hx = out.hx + (c.hx - out.hx) * w;
        const hz = out.hz + (c.hz - out.hz) * w;
        const l = Math.hypot(hx, hz) || 1;
        out.hx = hx / l;
        out.hz = hz / l;
      }
    }
    return out;
  }

  /** Place the hull on its way: the ends of the boat follow the way, so the bow leads into a bend. */
  _pose(b) {
    const h = b.t.length * 0.3;
    this._at(b, b.s, _p);
    let hx = _p.hx;
    let hz = _p.hz;
    let x = _p.x;
    let z = _p.z;
    // (the middle stays on the way: the survey saw it fit under the vaults there)
    if (b.lane.closed || ((b.back || b.ease || b.s > h) && (b.joint || b.s < b.lane.length - h))) {
      this._at(b, b.s + h, _a);
      this._at(b, b.ease ? Math.max(0, b.s - h) : b.s - h, _b);
      hx = _a.x - _b.x;
      hz = _a.z - _b.z;
      const l = Math.hypot(hx, hz) || 1;
      hx /= l;
      hz /= l;
    }
    const c = b.call;
    if (c && c.raft && (b.mode === MODE.SLIDE || b.mode === MODE.RAFT)) {
      const w = smooth(b.slide);
      x += (c.x - x) * w;
      z += (c.z - z) * w;
      hx += (c.hx - hx) * w;
      hz += (c.hz - hz) * w;
      const l = Math.hypot(hx, hz) || 1;
      hx /= l;
      hz /= l;
    }
    const past = c && !c.raft ? b.lane.delta(c.s, b.s) : 1e9;
    if (c && !c.raft && past > -c.reach && past < c.reachOut + h) {
      // As it leaves, the bow goes out and the stern swings in: it is pushed off so far that its side clears the pontoon.
      const e = c.landing.length / 2;
      let off = 0;
      for (let k = 0; k < SIDE.length; k += 2) {
        const f = (SIDE[k] * b.t.length) / 2;
        const w = (SIDE[k + 1] * b.t.beam) / 2;
        const ex = x + hx * f - hz * w - c.x;
        const ez = z + hz * f + hx * w - c.z;
        const along = Math.abs(ex * c.hx + ez * c.hz);
        if (along < e + 2) off = Math.max(off, (0.12 - (ex * c.hz - ez * c.hx)) * Math.min(1, (e + 2 - along) / 2));
      }
      off = Math.min(off, 1.5);
      x += c.hz * off;
      z -= c.hx * off;
    }
    if (b.ease) {
      const w = b.ferry && b.lane === b.ferry.out.lane ? 1 - smooth(b.s / 60) : 0;
      if (w > 0) {
        const co = Math.cos(b.ease.a * w);
        const si = Math.sin(b.ease.a * w);
        x += b.ease.x * w;
        z += b.ease.z * w;
        const u = hx;
        hx = u * co - hz * si;
        hz = u * si + hz * co;
      } else b.ease = null;
    }
    b.x = x;
    b.z = z;
    b.hx = hx;
    b.hz = hz;
    // the hull as a row of circles
    const n = b.count;
    const e = b.t.length / 2 - b.t.beam * 0.38;
    // (the stern is square: the last circle stands nearer to it, so that the corners of the transom are inside)
    const f = b.t.length / 2 - b.t.beam * 0.2;
    for (let i = 0; i < n; i++) {
      const a = n > 1 ? -f + ((e + f) * i) / (n - 1) : 0;
      b.hull[2 * i] = x + hx * a;
      b.hull[2 * i + 1] = z + hz * a;
    }
  }

  /** Claim the hull and the way ahead as far as the boat needs to stop, at most `free` metres. */
  _claim(b, free) {
    const n0 = b.count;
    const C = b.claim;
    let n = 0;
    for (let i = 0; i < n0 && n < CIRCLES; i++, n++) {
      C[2 * n] = b.hull[2 * i];
      C[2 * n + 1] = b.hull[2 * i + 1];
    }
    if (b.mode === MODE.RUN) {
      // (it gathers way until the next look)
      const v = Math.min(b.vt, b.v + b.t.accel * LOOK) + 0.05;
      const reach = Math.min(free, (v * v) / (2 * brake(b.t)) + v * LOOK * 1.6);
      const step = Math.max(1.6, b.t.beam * 0.6, reach / (CIRCLES - 10));
      const s0 = b.s + b.t.length / 2 - b.t.beam * 0.38;
      for (let a = Math.min(step, reach); reach > 0.05 && n < CIRCLES; ) {
        if (!b.lane.closed && !b.joint && s0 + a > b.lane.length) break;
        this._at(b, s0 + a, _p);
        C[2 * n] = _p.x;
        C[2 * n + 1] = _p.z;
        n++;
        if (a >= reach) break;
        a = Math.min(reach, a + step);
      }
    }
    b.claimN = n;
    this._bounds(b);
  }

  /** A circle about the claim of a boat. */
  _bounds(b) {
    const C = b.claim;
    const n = b.claimN;
    const mx = (C[0] + C[2 * n - 2]) / 2;
    const mz = (C[1] + C[2 * n - 1]) / 2;
    let r = 0;
    for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(C[2 * i] - mx, C[2 * i + 1] - mz));
    b.bx = mx;
    b.bz = mz;
    b.br = r + b.cr;
  }

  /** Metres a boat can go on along its way before it would touch the claim of another. */
  _freeAhead(b, look) {
    const near = _near;
    near.length = 0;
    const R = look + b.t.length / 2 + b.cr;
    for (const o of this.boats) {
      if (o === b || o.dead) continue;
      const dx = o.bx - b.x;
      const dz = o.bz - b.z;
      const m = R + o.br;
      if (dx * dx + dz * dz < m * m) near.push(o);
    }
    b.by = null;
    if (!near.length) return look;
    look = this._swing(b, look, near);
    const step = Math.max(1.2, b.t.beam * 0.45);
    const s0 = b.s + b.t.length / 2 - b.t.beam * 0.38;
    const thin = b.over > 25 ? MARGIN * 0.4 : 0;
    for (let a = step; a <= look + step; a += step) {
      if (!b.lane.closed && !b.joint && s0 + a > b.lane.length) break;
      this._at(b, s0 + a, _p);
      for (const o of near) {
        const r = b.cr + o.cr - thin;
        const ox = o.bx - _p.x;
        const oz = o.bz - _p.z;
        if (ox * ox + oz * oz > (o.br + b.cr) * (o.br + b.cr)) continue;
        const C = o.claim;
        for (let i = 0; i < o.claimN; i++) {
          const ex = C[2 * i] - _p.x;
          const ez = C[2 * i + 1] - _p.z;
          if (ex * ex + ez * ez < r * r) {
            b.by = o;
            return Math.max(0, a - step);
          }
        }
      }
    }
    return look;
  }

  /**
   * In a bend the ends of the hull swing outside the line its middle follows: metres it can go on before its bow or its
   * stern would brush a boat that lies at a pier or in a raft there. (Boats under way keep clear by their claims.)
   */
  _swing(b, look, near) {
    let any = false;
    for (const o of near) if (o.mode === MODE.MOORED || o.mode === MODE.RAFT) any = true;
    if (!any) return look;
    const h = b.t.length * 0.3;
    const bow = b.t.length / 2 - b.t.beam * 0.38;
    const stern = b.t.length / 2 - b.t.beam * 0.2;
    const step = Math.max(1.2, b.t.beam * 0.35);
    for (let a = step; a <= look + step; a += step) {
      if (!b.lane.closed && (b.s + a - h < 0 || (!b.joint && b.s + a + h > b.lane.length))) break;
      this._at(b, b.s + a + h, _a);
      this._at(b, b.s + a - h, _b);
      this._at(b, b.s + a, _p);
      let hx = _a.x - _b.x;
      let hz = _a.z - _b.z;
      const l = Math.hypot(hx, hz) || 1;
      hx /= l;
      hz /= l;
      for (const o of near) {
        if (o.mode !== MODE.MOORED && o.mode !== MODE.RAFT) continue;
        const r = b.cr + o.cr - 0.35;
        for (let i = 0; i < o.count; i++) {
          const ex = o.hull[2 * i] - _p.x;
          const ez = o.hull[2 * i + 1] - _p.z;
          if (Math.hypot(ex - hx * bow, ez - hz * bow) < r || Math.hypot(ex + hx * stern, ez + hz * stern) < r) {
            // (one that lies so close already goes on: it would only stand there)
            const was = Math.min(Math.hypot(o.hull[2 * i] - b.hull[0], o.hull[2 * i + 1] - b.hull[1]), Math.hypot(o.hull[2 * i] - b.hull[2 * b.count - 2], o.hull[2 * i + 1] - b.hull[2 * b.count - 1]));
            if (was < r) continue;
            b.by = o;
            return Math.max(0, a - step);
          }
        }
      }
    }
    return look;
  }

  /** Is somebody alongside on that side (1 right, -1 left), so near that it had better not draw over yet? */
  _abreast(b, dir) {
    for (const o of this.boats) {
      if (o === b || o.dead) continue;
      const dx = o.x - b.x;
      const dz = o.z - b.z;
      const along = dx * b.hx + dz * b.hz;
      if (Math.abs(along) > (o.t.length + b.t.length) / 2 + 12) continue;
      const right = (dz * b.hx - dx * b.hz) * dir;
      if (right > 0 && right < b.cr + o.cr + 4) return true;
    }
    return false;
  }

  /** Speed it would like here, m/s. */
  _cruise(b) {
    const L = b.lane;
    const i = L.index(b.s);
    if (b.t.sup) return 1.25 * b.pace;
    const c = b.link ? WATER.RIVER : waterClass(L.half[i] * 2);
    let v = b.t.speed[c] || b.t.speed[2];
    if (b.link) v = Math.min(v, b.t.ferry ? 5 : 2.6);
    else if (b.t.ferry && b.joint && b.side) {
      // (somebody alongside kept it from drawing over to the middle, where the other way begins: it eases off)
      const d = L.delta(b.s, b.joint.s);
      if (d > 0) v = Math.min(v, Math.max(0.6, ((d - 8) * 0.02) / Math.abs(b.side)));
    }
    if (!b.t.foils) v *= b.pace;
    if (L.under[i]) v = Math.min(v, b.t.canal ? 2.6 : v);
    return Math.min(v, L.vmax[i]);
  }

  /* ----------------------------------------------------------------------------------------------- gates */

  _take(b, g) {
    const G = this.gates[g.gate];
    if (G.dir !== g.dir) G.streak = 0;
    G.dir = g.dir;
    G.inside++;
    G.streak++;
    b.passes.push(g);
    this.stats.passes++;
  }

  _drop(g) {
    const G = this.gates[g.gate];
    if (--G.inside <= 0) {
      G.inside = 0;
      G.dir = 0;
    }
  }

  /** Leave the gates that lie behind; metres to the hold point of the next closed one ahead (or Infinity). */
  _gate(b, dt) {
    const L = b.lane;
    const half = b.t.length / 2;
    for (let k = b.passes.length - 1; k >= 0; k--) {
      const g = b.passes[k];
      if (L.delta(g.s1, b.s - half) > 1.5) {
        this._drop(g);
        b.passes.splice(k, 1);
      }
    }
    b.asked = null;
    if (!L.gates.length) return Infinity;
    let stop = Infinity;
    for (const g of L.gates) {
      if (b.passes.includes(g)) continue;
      const to = L.delta(b.s + half, g.s0) - HOLD;
      if (to < -half - 4 || to > 70) continue;
      if (to > Math.max(16, (b.v * b.v) / (2 * brake(b.t)) + 12)) {
        stop = Math.min(stop, to);
        continue;
      }
      if (this._ask(b, g, dt)) continue;
      b.asked = g;
      stop = Math.min(stop, Math.max(0, to));
    }
    return stop;
  }

  /** May this boat go into a gate now? Takes it (and any gate right behind it) when it may. */
  _ask(b, g, dt) {
    const L = b.lane;
    const list = [g];
    // a gate that begins before the boat would be out of this one goes with it
    for (;;) {
      const last = list[list.length - 1];
      const next = L.gates.find((o) => !o.inner && !list.includes(o) && !b.passes.includes(o) && L.ahead(last.s1, o.s0) < b.t.length + 2 * HOLD + 3);
      if (!next || list.length > 4) break;
      list.push(next);
    }
    // (one that could not leave it on the far side does not hold up the others)
    if (!this._roomBeyond(b, list[list.length - 1])) return false;
    let ok = true;
    for (const o of list) {
      const G = this.gates[o.gate];
      if ((G.inside > 0 && G.dir !== o.dir) || (G.inside >= G.cap && !b.ridden)) ok = false;
      else if (!b.ridden) {
        const me = o.dir > 0 ? 0 : 1;
        const other = G.wait[1 - me];
        // others have waited longer on the far side: they go first; and no endless procession past them
        if (G.inside === 0 && other > Math.max(G.wait[me], b.wait) + 0.01) ok = false;
        if (G.inside > 0 && ((other > 6 && G.streak >= PLATOON) || other > 40)) ok = false;
      }
    }
    if (!ok) {
      // it waits at every gate of the row, but not where those inside a further one still have to come out
      for (let k = 0; k < list.length; k++) {
        const o = list[k];
        let out = false;
        for (let m = k + 1; m < list.length; m++) {
          const G = this.gates[list[m].gate];
          if (G.inside > 0 && G.dir !== list[m].dir) out = true;
        }
        if (out) continue;
        const G = this.gates[o.gate];
        const me = o.dir > 0 ? 0 : 1;
        G.wait[me] = Math.max(G.wait[me], b.wait + (b.ridden ? 40 : 0) + dt);
      }
      return false;
    }
    for (const o of list) {
      const G = this.gates[o.gate];
      const me = o.dir > 0 ? 0 : 1;
      G.wait[me] = 0;
      this._take(b, o);
    }
    // a blast before the narrows (life.md 8.4)
    if (L.ahead(list[0].s0, list[list.length - 1].s1) > 60 || b.wait > 5) b.horn = 1;
    return true;
  }

  /** Can the boat clear the gate, or does another lie right behind it? */
  _roomBeyond(b, g) {
    for (let a = b.t.length * 0.4; a <= b.t.length + 8; a += b.t.beam) {
      this._at(b, g.s1 + a, _p);
      for (const o of this.boats) {
        if (o === b || o.dead || o.v > 0.3) continue;
        const dx = o.bx - _p.x;
        const dz = o.bz - _p.z;
        if (dx * dx + dz * dz > (o.br + b.cr) * (o.br + b.cr)) continue;
        for (let i = 0; i < o.count; i++) {
          if (Math.hypot(o.hull[2 * i] - _p.x, o.hull[2 * i + 1] - _p.z) < b.cr + o.cr) return false;
        }
      }
    }
    return true;
  }

  /* ------------------------------------------------------------------------------------------- moving */

  _move(dt, q) {
    // the waits of the gates are told anew by those who wait
    for (const G of this.gates) {
      G.wait[0] = Math.max(0, G.wait[0] - dt * 4);
      G.wait[1] = Math.max(0, G.wait[1] - dt * 4);
    }
    const boats = this.boats;
    // the player's boat decides first
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < boats.length; i++) {
        const b = boats[i];
        if (b.dead || (pass === 0) !== b.ridden) continue;
        this._step(b, dt, q);
      }
    }
  }

  _step(b, dt, q) {
    switch (b.mode) {
      case MODE.MOORED:
        this._lie(b, dt, q);
        return;
      case MODE.SLIDE:
        this._slide(b, dt);
        return;
      case MODE.RAFT:
        b.v = 0;
        return;
      case MODE.STATION:
        b.v = 0;
        return;
      case MODE.ASTERN:
        this._astern(b, dt);
        return;
      default:
    }
    const L = b.lane;
    const br = brake(b.t);
    // the look-out is not kept every frame: what was free stays free until the next look, less the way made since
    b.next -= dt;
    if (b.next <= 0) {
      b.next += LOOK;
      if (b.next < 0) b.next = 0;
      this._decide(b, Math.max(dt, LOOK), q);
      if (b.mode !== MODE.RUN) return;
    }
    const v = b.v + clamp(b.vt - b.v, -br * 2.4 * dt, b.t.accel * dt);
    b.v = Math.max(0, Math.min(v, b.room > 0 ? b.room / dt : 0));
    if (b.v < 0.02 && b.vt < 0.02) b.v = 0;
    const go = b.v * dt;
    b.room -= go;
    b.way += go;
    if (go > 0) {
      b.s = L.wrap(b.s + go);
      if (b.t.ferry && !b.link) {
        // the ways to and from the pier join the middle of the river: it draws over to its own side after the one
        // and back in good time before the other
        const want = b.joint && L.delta(b.s, b.joint.s) < 800 ? 0 : RIGHT;
        const d = clamp(want - b.side, -0.02 * dt, 0.02 * dt);
        if (d && !this._abreast(b, Math.sign(d))) b.side += d;
      }
      this._pose(b);
    }
    if (b.back && L.delta(b.back.at, b.s) > 60) b.back = null;
    if (b.joint) this._cross(b);
    else if (b.link) this._linkEnd(b);
  }

  /** The look-out: how fast to go until the next look, and the water claimed for it. */
  _decide(b, dt, q) {
    const L = b.lane;
    const br = brake(b.t);
    let stop = this._gate(b, dt);
    // where it is going to lie
    const c = b.call;
    if (c) {
      const to = L.delta(b.s, c.s);
      if (to > -0.5 && !c.done) stop = Math.min(stop, Math.max(0, to));
      // (its stern is still on the way out from the berth when its middle is back on the lane: let go sooner and the
      // hull turns by some degrees at once)
      if (to < -c.reachOut - b.t.length * 0.3 - 0.5) {
        this._freeCall(b);
        if (this.rng.next() < 0.55) this._nextCall(b, false);
      }
    }
    if (b.link && !b.joint) stop = Math.min(stop, Math.max(0, L.length - b.s));
    b.yields = false;
    if (b.convoy) stop = Math.min(stop, this._drawAhead(b, q));
    else if (this.convoyNear) {
      let to = this._shipsWay(b, L, b.s);
      const j = b.joint;
      if (j) {
        const o = L.delta(b.s, j.s);
        if (o > 0 && o < 120) to = Math.min(to, this._shipsWay(b, j.lane, j.at - o));
      }
      if (to < 1) b.yields = true;
      stop = Math.min(stop, to);
    }
    const cruise = this._cruise(b);
    const look = Math.min(b.t.ferry ? 380 : 170, (cruise * cruise) / (2 * br) + cruise * 1.6 + 5);
    let free = this._freeAhead(b, look);
    // a boat behind another keeps its distance under way
    if (free < look && b.by && b.by.v > 0.4 && b.by.mode === MODE.RUN) free = Math.max(0, free - 1.1 * b.v);
    const room = Math.min(free, stop);
    let vt = Math.min(cruise, Math.sqrt(2 * br * 0.8 * Math.max(0, room - 0.15)));
    if (c && !c.done && L.delta(b.s, c.s) < 14) vt = Math.min(vt, Math.max(0.25, vt));
    b.vt = vt;
    b.room = room;
    this._claim(b, free);
    // waiting, and why
    if (b.v < 0.12 && vt < 0.3) {
      b.wait += dt;
      if (!b.asked && !b.yields && !(c && !c.done && Math.abs(L.delta(b.s, c.s)) < 1) && !b.convoy) {
        b.over += dt;
        if (b.over > 60 && b.over - dt <= 60) this.stats.stalls++;
        if (b.over > 90) b.leave = true;
      }
    } else if (b.v > 0.5) b.wait = b.over = 0;
    if (c && !c.done && Math.abs(L.delta(b.s, c.s)) < 0.4) {
      b.v = 0;
      if (c.raft) {
        b.slide = 0;
        // somebody lies where it has to slide: it does not hold up the lane for long
        if (!this._beginSlide(b, 1) && b.wait > 20) this._freeCall(b);
        return;
      } else {
        b.mode = MODE.MOORED;
        b.timer = this.service.has(c.landing.key) ? this.rng.range(70, 100) : this.rng.range(28, 60);
        b.off = b.look.occupancy * this.rng.range(0.4, 0.95);
        b.for = 0;
        this.stats.calls++;
        // alongside it is out of everybody's way: it does not keep the narrows shut while people get on and off
        for (const g of b.passes) this._drop(g);
        b.passes.length = 0;
      }
      this._claim(b, 0);
    }
  }

  /** At a landing: people get off, others get on, then it goes. */
  _lie(b, dt) {
    b.v = 0;
    b.for += dt;
    const c = b.call;
    const l = c && c.landing;
    if (b.hold > 0) b.hold -= dt;
    else b.timer -= dt;
    // the first third they get off, then the others get on
    const T = Math.max(8, b.for + Math.max(0, b.timer));
    const t = b.for / T;
    const low = b.occ - b.off;
    if (t < 0.4) {
      const k = smooth(t / 0.4);
      b.look.occupancy = b.occ - b.off * k;
      if (l) l.people = Math.max(l.people, 0.35 + 0.5 * k);
      b.crowd = b.crowd || clamp(this.rng.range(0.55, 1.1) * occupancy(this.q.hours, this.q.doy, this.q.weather ?? 1), 0.1, 0.98);
    } else {
      const k = smooth((t - 0.45) / 0.45);
      b.look.occupancy = low + (b.crowd - low) * k;
      if (l) l.people = 0.85 - 0.65 * k;
    }
    if (b.timer <= 0 && !(this.q.hours >= 23 && !b.ridden && b.for < 600)) {
      if (!this._departFree(b)) return;
      if (!this._askAgain(b, dt)) {
        b.wait += dt;
        return;
      }
      b.occ = b.look.occupancy = b.crowd || b.occ;
      b.crowd = 0;
      c.done = true;
      b.mode = MODE.RUN;
      b.wait = b.over = 0;
    }
  }

  /** A boat that lies inside a gate asks for it again before it leaves. */
  _askAgain(b, dt) {
    const L = b.lane;
    const half = b.t.length / 2;
    for (const g of L.gates) {
      if (b.passes.includes(g) || L.delta(g.s0 - HOLD, b.s + half) < 0 || L.delta(b.s - half, g.s1) < 0) continue;
      if (!this._ask(b, g, dt)) return false;
    }
    return true;
  }

  /** Nobody is coming down the lane, or going past, beside the boat that is about to leave. */
  _departFree(b) {
    for (const o of this.boats) {
      if (o === b || o.dead || o.mode !== MODE.RUN || o.v < 0.4) continue;
      const dx = o.x - b.x;
      const dz = o.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d > b.t.length + 26) continue;
      // (or abreast of it still: the hull that swings out would meet its side)
      const clear = dx * b.hx + dz * b.hz > (b.t.length + o.t.length) / 2 + 2;
      if (!clear && o.hx * b.hx + o.hz * b.hz > 0.5) return false;
    }
    return true;
  }

  /** The water a boat needs to slide between its lane and its place in the raft. */
  _claimSlide(b) {
    const was = b.slide;
    let n = 0;
    for (const w of [0, 0.5, 1]) {
      b.slide = w;
      this._pose(b);
      for (let i = 0; i < b.count && n < CIRCLES; i++, n++) {
        b.claim[2 * n] = b.hull[2 * i];
        b.claim[2 * n + 1] = b.hull[2 * i + 1];
      }
    }
    b.claimN = n;
    b.slide = was;
    this._pose(b);
    this._bounds(b);
  }

  /** Begin to slide into the raft (dir 1) or out of it (-1). False while others are in the way. */
  _beginSlide(b, dir) {
    const mode = b.mode;
    b.mode = MODE.SLIDE;
    this._claimSlide(b);
    if (!this._clear(b, -0.2, true)) {
      b.mode = mode;
      this._pose(b);
      this._claim(b, 0);
      return false;
    }
    b.slideDir = dir;
    return true;
  }

  /** Sideways into the raft or out of it, on the thrusters. The water is its own already. */
  _slide(b, dt) {
    const span = Math.max(3, Math.abs(b.call.d || 8));
    b.slide = clamp(b.slide + (0.42 / span) * dt * b.slideDir, 0, 1);
    this._pose(b);
    b.v = 0;
    if (b.slideDir > 0 && b.slide >= 1) {
      b.mode = MODE.RAFT;
      b.timer = 0;
      b.extra = true;
      b.look.occupancy = 0.04;
      b.occ = 0.04;
      this._claim(b, 0);
    } else if (b.slideDir < 0 && b.slide <= 0) {
      b.mode = MODE.RUN;
      b.extra = false;
      this._freeCall(b);
      this._claim(b, 0);
      b.look.occupancy = b.occ = 0.1;
      // to the landing to take people on
      this._nextCall(b, true);
    }
  }

  /* --------------------------------------------------------------------------------------------- calls */

  _freeCall(b) {
    const c = b.call;
    if (!c) return;
    if (c.raft) c.landing.slots[c.slot] = 0;
    else if (c.landing.reserved === b.id) c.landing.reserved = 0;
    b.call = null;
  }

  /** Give a boat a place to lie. */
  _setCall(b, c) {
    const l = this.landings[c.landing];
    const raft = c.raft >= 0;
    const off = (o) => (raft ? 0 : o.t.beam / 2 + 0.3);
    b.call = {
      s: c.s,
      d: c.d,
      x: c.x,
      z: c.z,
      hx: c.hx,
      hz: c.hz,
      landing: l,
      raft,
      slot: c.raft,
      done: false,
      off,
      reach: raft ? 1 : Math.min(c.before, Math.max(b.t.length * 1.45, Math.abs(c.d - b.t.beam) * 5.5)),
      reachOut: raft ? 1 : Math.min(c.after, Math.max(b.t.length * 1.45, Math.abs(c.d - b.t.beam) * 5.5)),
    };
    if (raft) l.slots[c.raft] = b.id;
    else l.reserved = b.id;
  }

  /** Can a boat call at a landing of a kind? */
  _fitsCall(t, l) {
    if (t.sup || t.moored || SERVICE.has(t.id)) return false;
    return l.type === 'pontoonS' ? t.length <= 21.5 : true;
  }

  /** Choose the next landing to call at; `soon`: the next one on the way. */
  _nextCall(b, soon) {
    if (b.call || !b.r || b.sup || b.ridden) return false;
    const list = this.calls[b.r.id];
    if (!list || !list.length) return false;
    const L = b.lane;
    let best = null;
    let bd = Infinity;
    for (const c of list) {
      if (c.raft >= 0) continue;
      const l = this.landings[c.landing];
      if (l.reserved || l.kept || !this._fitsCall(b.t, l)) continue;
      const a = L.ahead(b.s, c.s);
      if (a < Math.max(b.t.length * 1.6, Math.abs(c.d) * 6) + 15 || a > 2500) continue;
      const w = soon ? a : a * (0.4 + this.rng.next());
      if (w < bd) {
        bd = w;
        best = c;
      }
    }
    if (!best) return false;
    this._setCall(b, best);
    return true;
  }

  /**
   * The next landing on the way where a boat can still lay alongside (nobody else has it).
   * @param {Boat} b @param {number} [reach] metres along the lane @param {Object|null} [only] this landing or none
   * @returns {{landing: Object, call: Object, ahead: number}|null}
   */
  landingAhead(b, reach = 2500, only = null) {
    const list = b.r && this.calls[b.r.id];
    if (!list) return null;
    let best = null;
    let bd = reach;
    for (const c of list) {
      if (c.raft >= 0) continue;
      const l = this.landings[c.landing];
      if ((only && l !== only) || (l.reserved && l.reserved !== b.id) || !this._fitsCall(b.t, l)) continue;
      const a = b.lane.ahead(b.s, c.s);
      if (a < Math.max(b.t.length * 1.6, Math.abs(c.d) * 6) + 15 || a > bd) continue;
      bd = a;
      best = c;
    }
    return best ? { landing: this.landings[best.landing], call: best, ahead: bd } : null;
  }

  /**
   * Put in at the next landing on the way (the passenger wants to get off), or at a given one.
   * @returns {{landing: Object, ahead: number}|null}
   */
  stopNext(b, reach = 2500, only = null) {
    if (b.call && !b.call.done && !b.call.raft) return { landing: b.call.landing, ahead: b.lane.ahead(b.s, b.call.s) };
    if (b.call) return null;
    const n = this.landingAhead(b, reach, only);
    if (n) this._setCall(b, n.call);
    return n;
  }

  /** Hold a landing for a boat that is on its way there (the player's, coming home): nobody else calls any more. */
  keep(l, b) {
    l.kept = b.id;
    const o = l.reserved && l.reserved !== b.id && this.boats.find((q) => q.id === l.reserved);
    if (o && o.mode === MODE.RUN && o.call && !o.call.done && o.lane.ahead(o.s, o.call.s) > 60) this._freeCall(o);
  }

  /** A landing the player is near gets a boat: the next one that can call there, or a new one out of sight. */
  serve(l, q) {
    if (l.reserved) return this.boats.find((b) => b.id === l.reserved) || null;
    if (l.kept) return null;
    const li = this.landings.indexOf(l);
    let best = null;
    let bd = 900;
    for (const b of this.boats) {
      if (b.mode !== MODE.RUN || b.ridden || b.extra || !b.r || b.sup || !['fontanka', 'moika', 'neva', 'banquet', 'launch', 'taxi'].includes(b.t.id)) continue;
      if (b.call && (b.call.done || b.lane.ahead(b.s, b.call.s) < 60)) continue;
      const c = (this.calls[b.r.id] || []).find((o) => o.landing === li && o.raft < 0);
      if (!c) continue;
      const a = b.lane.ahead(b.s, c.s);
      if (a < 60 + b.t.length || !this._fitsCall(b.t, l)) continue;
      // the round trip of the rivers and canals is what a visitor comes for
      // (and from an open deck there is more to see than from under an awning)
      const w = (b.r.id.startsWith('classic') ? a : a * 2) * (b.t.id === 'fontanka' ? 1 : 2);
      if (w > bd) continue;
      bd = w;
      best = [b, c];
    }
    if (best) {
      this._freeCall(best[0]);
      this._setCall(best[0], best[1]);
      return best[0];
    }
    // nobody near: one sets out for it round the corner
    const rs = this.routes.filter((r) => (this.calls[r.id] || []).some((o) => o.landing === li && o.raft < 0));
    if (!rs.length || q.density === 0 || !inSeason(l.kind === 'neva' ? 'river' : 'canal', q.doy)) return null;
    const r = rs.find((o) => o.id.startsWith('classic')) || rs[0];
    const c = this.calls[r.id].find((o) => o.landing === li && o.raft < 0);
    const kinds = r.types.filter((t) => ['fontanka', 'moika', 'neva', 'launch'].includes(t));
    if (!kinds.length) return null;
    const t = TYPES[kinds.includes('fontanka') ? 'fontanka' : kinds[0]];
    for (let a = 130; a < 900; a += 25) {
      const s = r.lane.wrap(c.s - a);
      r.lane.at(s, 0, _p);
      const x = _p.x;
      const z = _p.z;
      if (!this._hidden(x, z, q, Math.hypot(x - q.px, z - q.pz))) continue;
      const b = this._place(t, r, r.lane, s, q);
      if (!b) continue;
      this._freeCall(b);
      this._setCall(b, c);
      return b;
    }
    return null;
  }

  /** A boat at the pontoon at once (the first look at a place). */
  _berthNow(l, q) {
    const li = this.landings.indexOf(l);
    const rs = this.routes.filter((r) => (this.calls[r.id] || []).some((o) => o.landing === li && o.raft < 0));
    if (!rs.length || !this._open(l, q)) return null;
    const r = this.rng.pick(rs);
    const c = this.calls[r.id].find((o) => o.landing === li && o.raft < 0);
    const kinds = r.types.filter((t) => ['fontanka', 'moika', 'neva', 'launch'].includes(t));
    if (!kinds.length) return null;
    const t = TYPES[kinds[0]];
    if (!this._fitsCall(t, l)) return null;
    const b = this._make(t, r, r.lane, c.s, q);
    this._setCall(b, c);
    this._pose(b);
    if (!this._clear(b, 0.2)) {
      b.call = null;
      l.reserved = 0;
      return null;
    }
    b.mode = MODE.MOORED;
    b.timer = this.rng.range(15, 60);
    b.off = b.look.occupancy * 0.6;
    b.for = this.rng.range(0, 25);
    this._claim(b, 0);
    this._add(b);
    return b;
  }

  _open(l, q) {
    return (q.density ?? 1) > 0 && inSeason(l.kind === 'neva' ? 'river' : 'canal', q.doy) && hourFactor(q.hours) > 0.2 && q.hours > 9 && q.hours < 23;
  }

  /* --------------------------------------------------------------------------------------------- rafts */

  /** Boats waiting their turn at the piers of the Fontanka (life.md 8.3): 2-5 of them, rafted. */
  _fillRaft(l, q) {
    if (!l.raft.length || Math.hypot(l.x - q.px, l.z - q.pz) > q.radius || (q.density ?? 1) <= 0 || !inSeason('canal', q.doy)) return;
    const li = this.landings.indexOf(l);
    const list = [];
    for (const r of this.routes) for (const c of this.calls[r.id] || []) if (c.landing === li && c.raft >= 0) list.push([r, c]);
    const want = Math.max(Math.min(2, l.raft.length), Math.round(l.raft.length * Math.min(1, 0.55 + 0.45 * this.rng.next()) * Math.min(1, 0.4 + 0.6 * (q.density ?? 1))));
    let n = l.slots.filter((s) => s).length;
    for (let k = 0; k < l.raft.length && n < want; k++) {
      if (l.slots[k]) continue;
      const slot = l.raft[k];
      if (slot.row > 0 && !l.slots[k - 1]) continue;
      const own = list.filter(([, c]) => c.raft === k);
      if (!own.length) continue;
      const [r, c] = own[this.rng.int(0, own.length - 1)];
      const kinds = r.types.filter((t) => t === 'fontanka' || t === 'moika');
      if (!kinds.length) continue;
      const b = this._make(TYPES[kinds[this.rng.int(0, kinds.length - 1)]], r, r.lane, c.s, q);
      this._setCall(b, c);
      b.mode = MODE.RAFT;
      b.slide = 1;
      b.extra = true;
      b.look.occupancy = b.occ = 0.04;
      this._pose(b);
      if (!this._clear(b, -0.3)) {
        this._freeCall(b);
        continue;
      }
      this._claim(b, 0);
      this._add(b);
      n++;
    }
  }

  /** Now and then a boat leaves a raft for the landing, or one that has done its round joins it. */
  _rafts(dt, q) {
    for (const b of this.boats) {
      if (b.mode !== MODE.RAFT || b.ridden) continue;
      const d = Math.hypot(b.x - q.px, b.z - q.pz);
      if (d > q.radius * 1.15 || ((q.density ?? 1) <= 0 && this._hidden(b.x, b.z, q, d))) b.dead = true;
    }
    this._raftT -= dt;
    if (this._raftT > 0) return;
    this._raftT = this.rng.range(20, 45);
    const open = q.hours > 9.5 && q.hours < 22.5;
    for (const l of this.landings) {
      if (!l.raft.length) continue;
      const d = Math.hypot(l.x - q.px, l.z - q.pz);
      if (d > q.radius) continue;
      if (d > q.radius * 0.7 && !l.slots.some((s) => s)) {
        this._fillRaft(l, q);
        continue;
      }
      if (!open || this.rng.next() > 0.3) continue;
      const used = l.slots.filter((s) => s).length;
      // (a pair at least stays: at every pier somebody waits for his turn, life.md 8.3)
      if (used > 2 && this.rng.next() < 0.3 + 0.2 * (used - 2)) {
        // the outermost of a row goes
        for (let k = l.raft.length - 1; k >= 0; k--) {
          const b = this.boats.find((o) => o.id === l.slots[k]);
          if (!b || b.mode !== MODE.RAFT || (l.raft[k + 1] && l.raft[k + 1].row > 0 && l.slots[k + 1])) continue;
          if ((this.target[l.water] || 0) < this.have[l.water]) break;
          if (this._beginSlide(b, -1)) break;
        }
      } else if (used < l.raft.length) {
        // one that comes this way ties up
        const li = this.landings.indexOf(l);
        let k = l.slots.findIndex((s, i) => !s && (l.raft[i].row === 0 || l.slots[i - 1]));
        if (k < 0) continue;
        for (const b of this.boats) {
          if (b.mode !== MODE.RUN || b.ridden || b.extra || b.call || !b.r || b.sup || (b.t.id !== 'fontanka' && b.t.id !== 'moika')) continue;
          const c = (this.calls[b.r.id] || []).find((o) => o.landing === li && o.raft === k);
          if (!c) continue;
          const a = b.lane.ahead(b.s, c.s);
          if (a < 40 || a > 700) continue;
          this._setCall(b, c);
          k = -1;
          break;
        }
      }
    }
  }

  /* ------------------------------------------------------------------------------------ paddle boards */

  /** A guided tour on paddle boards: a file of them in the early morning, when the canals are empty (life.md 8.3). */
  _supGroup(q) {
    const t = TYPES.sup;
    if (!t) return;
    const rs = this.routes.filter((r) => r.id === 'griboedov' || r.id === 'moika-fontanka' || r.id === 'classic');
    if (!rs.length) return;
    const r = this.rng.pick(rs);
    const L = r.lane;
    for (let k = 0; k < 10; k++) {
      const i = this.rng.int(0, L.n - 1);
      const d = Math.hypot(L.x[i] - q.px, L.z[i] - q.pz);
      if (d > q.radius * 0.8 || L.half[i] * 2 > 38 || (!q.warm && !this._hidden(L.x[i], L.z[i], q, d))) continue;
      const n = this.rng.int(4, 8);
      const group = this.nextId;
      for (let m = 0; m < n; m++) this._place(t, r, L, i * L.step - m * 6.5, q, { sup: group, extra: false, pace: 1 });
      return;
    }
  }

  /**
   * Three to six jet skis in a loose string over the open river, one group in a while (life.md 8.1). They come in from the
   * rim or from behind something, and are gone the same way.
   */
  _jetGroup(q) {
    const t = TYPES.jetski;
    const rs = this.routes.filter((r) => JETS_ON.includes(r.id));
    if (!t || !rs.length) return;
    const n = this.rng.int(3, 6);
    const group = this.nextId;
    let r = null;
    for (let k = 0; k < 16 && !r; k++) {
      const p = this.rng.pick(rs);
      const L = p.lane;
      const i = this.rng.int(0, L.n - 1);
      const d = Math.hypot(L.x[i] - q.px, L.z[i] - q.pz);
      if (d > q.radius || L.half[i] * 2 < 110 || !this._hidden(L.x[i], L.z[i], q, d)) continue;
      const lead = this._place(t, p, L, i * L.step, q, { sup: group, extra: false, side: this.rng.range(-0.6, 0.6) });
      if (!lead) continue;
      r = p;
      for (let m = 1; m < n; m++) this._place(t, p, L, lead.s - m * this.rng.range(9, 14), q, { sup: group, extra: false, pace: lead.pace, side: clamp(lead.side + (m & 1 ? 0.45 : -0.35), -1, 1) });
    }
    this._jetT = r ? this.rng.range(90, 260) : 5;
  }

  /* ------------------------------------------------------------------------------- the night flotilla */

  /** Excursion ships gather before Palace Bridge, hold station while the convoy passes, and go home. */
  _flotilla(dt, q) {
    if (!this.stations.length) return;
    const f = flotillaFactor(q.hours, q.doy) * Math.min(1.25, q.density ?? 1);
    let n = 0;
    let near = false;
    for (const st of this.stations) {
      if (st.boat) n++;
      if (Math.hypot(st.x - q.px, st.z - q.pz) < q.radius) near = true;
    }
    const L0 = f > 0 || n ? 0 : 1;
    this.loose = q.warm ? L0 : clamp(this.loose + clamp(L0 - this.loose, -dt / 40, dt / 40), 0, 1);
    const h = flotillaHours(q.hours);
    const want = Math.round(f * this.stations.length);
    if (!near) {
      if (n) for (const b of this.boats) if (b.station && !b.ridden) b.dead = true;
      return;
    }
    const neva = this.lanes.neva;
    if (q.warm) {
      for (const st of this.stations) {
        if (n >= want) break;
        if (st.boat || !st.link || barred(st, q.doy)) continue;
        const b = this._make(pick(st), neva, st.link, st.link.length, q);
        this._pose(b);
        if (!this._clear(b, 0)) continue;
        this._moor(b, st);
        this._claim(b, 0);
        this._add(b);
        n++;
      }
      return;
    }
    this._flotT = (this._flotT || 0) - dt;
    if (this._flotT > 0) return;
    this._flotT = 1.5;
    if (n < want && h < 0) {
      // the next one sets out for its place
      for (const st of this.stations) {
        if (st.boat || !st.link || barred(st, q.doy)) continue;
        const t = pick(st);
        if (!neva.types.includes(t.id) && t.id !== 'banquet') continue;
        // up the river lane, as far back as it is out of sight
        for (let a = 60; a < 1500; a += 60) {
          const s = neva.lane.wrap(st.from - a);
          neva.lane.at(s, 0, _p);
          const x = _p.x;
          const z = _p.z;
          const d = Math.hypot(x - q.px, z - q.pz);
          if (!this._hidden(x, z, q, d) && !(d > 520 && (q.eye ?? 5) < 26)) continue;
          if (t.id === 'banquet' && this._bridgeBetween(neva.lane, s, st.from)) continue;
          const b = this._place(t, neva, neva.lane, s, q, { extra: true, side: 0 });
          if (!b) continue;
          this._freeCall(b);
          b.joint = { s: st.from, lane: st.link, at: 0, link: { station: st } };
          b.side = 0;
          b.station = st;
          b.look.occupancy = b.occ = 0.9;
          st.boat = b.id;
          return;
        }
        return;
      }
    }
    if (n > want && h > 0) {
      // the outer rank first; one that has others in its way lets them go before it
      for (const st of this.leaving) {
        const b = st.boat && this.boats.find((o) => o.id === st.boat);
        if (!b || b.mode !== MODE.STATION || b.ridden) continue;
        if (!st.exit || this._hidden(b.x, b.z, q, Math.hypot(b.x - q.px, b.z - q.pz))) {
          if (!st.exit && !this._hidden(b.x, b.z, q, Math.hypot(b.x - q.px, b.z - q.pz))) continue;
          b.dead = true;
          return;
        }
        if (this._leave(b, st)) return;
      }
    }
  }

  /** Set out from a station: astern first when the bridge is too near to turn. False while the way is not free. */
  _leave(b, st) {
    const E = st.exit;
    b.lane = st.link;
    b.s = st.link.length;
    if (E.astern > 0) {
      // the water behind belongs to it until it is through
      this._claimBehind(b, E.astern);
      if (!this._clear(b, 0.4, true) || !this._clearWay(b, E.lane, E.lane.length)) {
        this._claim(b, 0);
        return false;
      }
      b.mode = MODE.ASTERN;
      b.left = E.astern;
      return true;
    }
    if (!this._clearWay(b, E.lane, E.lane.length)) return false;
    this._away(b);
    return true;
  }

  /** On to the way home. */
  _away(b) {
    const st = b.station;
    const E = st.exit;
    b.lane = E.lane;
    b.s = 0;
    b.link = { exit: true };
    b.joint = { s: E.lane.length, lane: this.lanes.neva.lane, at: E.at, route: this.lanes.neva, link: null };
    b.back = { lane: st.link, s: st.link.length - E.astern, at: 0 };
    b.station = null;
    st.boat = 0;
    b.mode = MODE.RUN;
    b.v = 0;
    b.leave = true;
    b.wait = b.over = 0;
    b.next = 0;
    this._claim(b, 0);
  }

  /** Are the first metres of a way clear of the ships that lie still? */
  _clearWay(b, lane, reach) {
    for (let a = 0; a <= Math.min(reach, lane.length); a += 4) {
      lane.at(a, 0, _p);
      const x = _p.x;
      const z = _p.z;
      for (const o of this.boats) {
        if (o === b || o.dead || o.v > 0.3) continue;
        const dx = o.x - x;
        const dz = o.z - z;
        const far = o.t.length / 2 + b.t.beam;
        if (dx * dx + dz * dz > far * far) continue;
        for (let i = 0; i < o.count; i++) if (Math.hypot(o.hull[2 * i] - x, o.hull[2 * i + 1] - z) < b.cr + o.cr + 0.5) return false;
      }
    }
    return true;
  }

  /** Claim the hull and the way astern of it. */
  _claimBehind(b, reach) {
    this._claim(b, 0);
    let n = b.claimN;
    const s0 = b.s - b.t.length / 2;
    const step = b.t.beam * 0.95;
    for (let a = step * 0.5; n < CIRCLES; a += step) {
      this._at(b, Math.max(0, s0 - Math.min(a, reach)), _p);
      b.claim[2 * n] = _p.x;
      b.claim[2 * n + 1] = _p.z;
      n++;
      if (a >= reach) break;
    }
    b.claimN = n;
    this._bounds(b);
  }

  _bridgeBetween(L, a, b) {
    const d = L.ahead(a, b);
    for (const c of L.crossings) if (L.ahead(a, c.s0) < d) return true;
    return false;
  }

  _moor(b, st) {
    st.boat = b.id;
    b.station = st;
    b.link = null;
    b.mode = MODE.STATION;
    b.extra = true;
    b.v = 0;
    b.x = st.x;
    b.z = st.z;
    b.look.occupancy = b.occ = 0.92;
  }

  /** Backing out of the ranks into the open river, where it can turn. */
  _astern(b, dt) {
    const go = Math.min(b.left, b.v * dt);
    b.v = Math.min(1.4, Math.sqrt(2 * 0.12 * Math.max(0, b.left - go) + 0.01), b.v + 0.09 * dt);
    b.left -= go;
    b.s -= go;
    b.way += go;
    this._pose(b);
    if (b.left < 0.05) {
      this._away(b);
      return;
    }
    b.next -= dt;
    if (b.next <= 0) {
      b.next = 0.5;
      this._claimBehind(b, b.left);
    }
  }

  /** Over the joint from one way to the next: off the lane to a station or a pier, or back onto the lane. */
  _cross(b) {
    const j = b.joint;
    const o = b.lane.delta(j.s, b.s);
    if (o < 0 || o > 60) return;
    b.back = { lane: b.lane, s: j.s, at: j.at };
    b.lane = j.lane;
    b.s = j.at + o;
    b.joint = null;
    b.link = j.link || null;
    if (j.route) b.r = j.route;
    // home again: one of the others now, and gone as soon as nobody looks
    if (b.leave && !b.link) b.extra = false;
  }

  /** At the end of its way: lie there. */
  _linkEnd(b) {
    const k = b.link;
    if (b.s < b.lane.length - 0.7 || b.v > 0.35) return;
    if (k.station) this._moor(b, k.station);
    else if (k.pier) {
      b.link = null;
      b.mode = MODE.STATION;
      b.v = 0;
      b.atPier = true;
      b.inbound = false;
      b.look.occupancy = b.occ = 0.2;
    }
    this._claim(b, 0);
  }

  /* --------------------------------------------------------------------------------------- the convoy */

  /** Metres to the hold point before a lifting span that is not open long enough for this ship. */
  _drawAhead(b, q) {
    const L = b.lane;
    const half = b.t.length / 2;
    let stop = Infinity;
    for (const c of L.crossings) {
      if (!drawSpan(c.name)) continue;
      const to = c.s0 - (b.s + half) - 45;
      if (to < -30 || to > 320) continue;
      const need = ((c.s1 - c.s0 + b.t.length + 60 + Math.max(0, to)) / 2.4 / 3600) * (q.rate ?? 1);
      if (drawOpening(c.name, q.hours, q.doy) >= 0.98 && drawOpening(c.name, (q.hours + need) % 24, q.doy) >= 0.98) continue;
      stop = Math.min(stop, Math.max(0, to));
    }
    return stop;
  }

  /** River-sea ships in line ahead through the open bridges, one every 3-6 minutes (life.md 10.4). */
  _convoy(dt, q) {
    this.convoyNear = false;
    const cargo = TYPES.cargo;
    if ((q.density ?? 1) <= 0) return;
    for (const c of this._convoys) {
      const r = this.lanes[c.lane];
      if (!r.types.includes('cargo')) continue;
      const L = r.lane;
      const mark = L.crossings.find((o) => o.name === c.mark);
      if (!mark) continue;
      const v = cargo.speed[2] * 0.98;
      const h = q.hours > 12 ? q.hours - 24 : q.hours;
      const T = this._convoyDays[c.lane] || (this._convoyDays[c.lane] = { doy: -1, times: null });
      if (T.doy !== q.doy) (T.doy = q.doy), (T.times = convoyTimes(c, q.doy, this.seed));
      const times = T.times;
      if (!times.length || h < times[0] - 0.8 || h > times[times.length - 1] + 1.2) continue;
      // near enough to be seen? they are followed all along the river, so that none appears in the open
      if (!this._nearLane(L, q, Math.max(1600, q.radius * 1.3))) {
        for (const b of this.boats) if (b.convoy === c && !b.ridden) b.dead = true;
        c.primed = false;
        continue;
      }
      this.convoyNear = true;
      const prime = q.warm || !c.primed;
      c.primed = true;
      for (let k = 0; k < times.length; k++) {
        // when it enters the lane, to be at the first bridge at its time
        const t0 = times[k] - (mark.s0 - cargo.length) / v / 3600;
        const s = cargo.length + 1 + (h - t0) * 3600 * v;
        if (s < cargo.length || s > L.length - cargo.length - 1) continue;
        const key = c.lane + k;
        if (this.boats.some((b) => b.convoyKey === key)) continue;
        if (!prime && s > cargo.length + 1 + 120 * Math.max(1, q.rate ?? 1)) continue;
        const b = this._place(cargo, r, L, prime ? s : cargo.length + 1, q, { extra: true, convoy: c, convoyKey: key, pace: 1, side: 0, v });
        if (b) b.look.occupancy = 1;
      }
    }
    for (const b of this.boats) {
      if (!b.convoy) continue;
      const last = b.lane.crossings.length ? b.lane.crossings[b.lane.crossings.length - 1].s1 : 0;
      const d = Math.hypot(b.x - q.px, b.z - q.pz);
      if (b.s > b.lane.length - b.t.length - 8 || (b.s > last + 700 && (d > 1100 || this._hidden(b.x, b.z, q, d)))) b.dead = true;
      else if (b.wait > 900 && this._hidden(b.x, b.z, q, d)) b.dead = true;
    }
  }

  _nearLane(L, q, r) {
    for (let i = 0; i < L.n; i += 60) if (Math.hypot(L.x[i] - q.px, L.z[i] - q.pz) < r) return true;
    return false;
  }

  /**
   * Nobody crosses the bows of the convoy: metres from the bow at `s` of a way to the next stretch the ships need
   * before this boat could be through it (Infinity when there is none).
   */
  _shipsWay(b, L, s) {
    const half = b.t.length / 2;
    const reach = (b.v * b.v) / (2 * brake(b.t)) + 25;
    let stop = Infinity;
    for (const z of L.zones) {
      const to = L.delta(s + half, z.s0) - 4;
      if (to < -5 || to > reach || this._zoneFree(b, z, z.s1 - z.s0 + 2 * half + Math.max(0, to))) continue;
      stop = Math.min(stop, Math.max(0, to));
    }
    return stop;
  }

  /** Can a boat be through a stretch shared with the convoy (`way` metres to go) before the next ship comes? */
  _zoneFree(b, z, way) {
    const need = way / Math.max(1.2, Math.min(3, this._cruise(b))) + 20;
    for (const o of this.boats) {
      if (!o.convoy || o.dead || o.lane !== this._bigLanes[z.k]) continue;
      const h = o.t.length / 2;
      if (o.s - h > z.c1 + 10) continue;
      if ((z.c0 - o.s - h) / o.t.speed[2] < need) return false;
    }
    return true;
  }

  /* ----------------------------------------------------------------------------------- the hydrofoils */

  /**
   * A hydrofoil leaves its pier for Peterhof every half hour, a catamaran for Kronstadt six times a day, and one comes back
   * between (life.md 8.2).
   */
  _ferry(F, q) {
    const t = F.t;
    const pier = F.pier;
    const near = Math.hypot(pier.x - q.px, pier.z - q.pz) < q.radius * 1.4 || this._nearLane(F.out.to.lane, q, q.radius);
    const T = F.times(q.hours, q.doy, F.now);
    let lies = null;
    let comes = false;
    for (const b of this.boats) {
      if (b.t !== t) continue;
      if (b.atPier) lies = b;
      if (b.inbound) comes = true;
    }
    if (!near || (q.density ?? 1) <= 0 || (q.wind || 0) > 14) {
      if (lies && !lies.ridden) lies.dead = true;
      return;
    }
    if (!T.open) {
      if (lies && this._hidden(lies.x, lies.z, q, Math.hypot(lies.x - q.px, lies.z - q.pz))) lies.dead = true;
      return;
    }
    // at the pier: people going aboard
    if (!lies && !comes && T.toGo < 14 && T.toGo > 0.4) {
      const d = Math.hypot(pier.x - q.px, pier.z - q.pz);
      if (q.warm || this._hidden(pier.x, pier.z, q, d) || d > q.radius) {
        const b = this._make(t, F.out.to, F.out.lane, 0, q);
        b.mode = MODE.STATION;
        b.atPier = true;
        b.extra = true;
        this._ready(b, F);
        if (this._clear(b, 0)) {
          this._claim(b, 0);
          this._add(b);
        }
      }
    }
    if (lies) {
      // (one that came in lies ready to go out again)
      if (!lies.joint) this._ready(lies, F);
      lies.look.occupancy = lies.occ = clamp(1 - T.toGo / 14, 0.1, 0.95);
      if (T.gone < 1.2 && F.left !== T.index) {
        F.left = T.index;
        lies.mode = MODE.RUN;
        lies.atPier = false;
        lies.horn = 1;
      }
    }
    // the one that comes back
    if (T.inbound && F.came !== T.index && F.in && !lies && !comes) {
      const L = F.in.from.lane;
      for (let s = t.length + 2; s < F.in.at - 300; s += 60) {
        L.at(s, 0, _p);
        const x = _p.x;
        const z = _p.z;
        const d = Math.hypot(x - q.px, z - q.pz);
        if (d < q.radius * 0.8 && !this._hidden(x, z, q, d)) break;
        if (d > q.radius * 1.4) continue;
        const b = this._place(t, F.in.from, L, s, q, { extra: true, inbound: true, side: RIGHT });
        if (b) {
          F.came = T.index;
          b.joint = { s: F.in.at, lane: F.in.lane, at: 0, link: { pier: true } };
        }
        break;
      }
    }
    for (const b of this.boats) {
      if (b.t !== t || b.atPier) continue;
      if (!b.link && !b.joint && b.s > b.lane.length - t.length - 10) b.dead = true;
    }
  }

  /** At the pier, bows to the way out. */
  _ready(b, F) {
    const { x, z, hx, hz } = b;
    b.ferry = F;
    b.lane = F.out.lane;
    b.s = 0;
    b.back = null;
    b.ease = null;
    b.link = { exit: true };
    b.joint = { s: b.lane.length, lane: F.out.to.lane, at: F.out.at, route: F.out.to, link: null };
    b.r = F.out.to;
    this._pose(b);
    // one that has just come in lies as it came to rest; it takes the line of the way out as it leaves
    const came = Math.hypot(x - b.x, z - b.z) < 12 && hx * b.hx + hz * b.hz > 0.9;
    const r = came ? { x, z, hx, hz } : { x: b.x, z: b.z, hx: b.hx, hz: b.hz };
    b.ease = { x: 0, z: 0, a: 0 };
    this._pose(b);
    b.ease.x = r.x - b.x;
    b.ease.z = r.z - b.z;
    b.ease.a = Math.atan2(b.hx * r.hz - b.hz * r.hx, b.hx * r.hx + b.hz * r.hz);
    this._pose(b);
    this._claim(b, 0);
  }

  /* -------------------------------------------------------------------------------------- on the waves */

  /** Heave, trim, heel, foils and the wake of the boats near the player. */
  _float(dt, q) {
    const W = this.water;
    const height = W.heightAt;
    const add = W.addWake;
    const T = this.time;
    // boats leave a wake where the wake texture is (water/wakeSpan.js), further out from the air than from the bank
    const reach = wakeExtent(wakeLevel(q.eye ?? 5)) * 0.6;
    // and near by the waves themselves (water/kelvin.js)
    const waves = W.wakeTrail && W.wakeReach ? W.wakeReach() : 0;
    for (const b of this.boats) {
      const t = b.t;
      const yaw = Math.atan2(-b.hx, -b.hz);
      let dy = yaw - b.yaw;
      dy = dy > Math.PI ? dy - 2 * Math.PI : dy < -Math.PI ? dy + 2 * Math.PI : dy;
      const rate = dt > 0 ? clamp(dy / dt, -0.4, 0.4) : 0;
      b.turn += (rate - b.turn) * Math.min(1, dt * 2);
      b.yaw = yaw;
      const dx = b.x - q.px;
      const dz = b.z - q.pz;
      const d2 = dx * dx + dz * dz;
      const near = d2 < 700 * 700;
      let y = -2.6;
      let p = 0;
      let r = 0;
      if (near && height) {
        const a = Math.min(t.length * 0.35, 9);
        const w = t.beam * 0.35;
        const y0 = height(b.x, b.z);
        const y1 = height(b.x + b.hx * a, b.z + b.hz * a);
        const y2 = height(b.x - b.hz * w, b.z + b.hx * w);
        const soft = clamp(t.roll, 0.03, 1);
        y = -2.6 + (y0 * 0.5 + y1 * 0.5 + 2.6) * (0.25 + 0.75 * soft);
        p = Math.atan2(y1 - y0, a) * 0.6 * soft;
        r = Math.atan2(y0 - y2, w) * 0.5 * soft;
      }
      const fast = b.v > 5.5 && t.canal && t.length < 12;
      // a launch lifts its bow on the plane; a big boat sinks a little by the stern
      p += (fast ? 0.055 : 0.004) * Math.min(1, b.v / (fast ? 9 : 4)) * (0.4 + 0.6 * t.roll);
      r += clamp(b.turn * b.v * (fast ? 0.05 : -0.02), -0.12, 0.12) * t.roll + Math.sin(T * (0.75 + 0.5 * t.roll) + b.phase) * 0.012 * t.roll;
      const k = dt > 0 ? 1 - Math.exp(-dt * 2.2) : 1;
      b.pitch += (p - b.pitch) * k;
      b.roll += (r - b.roll) * k;
      const lift = t.foils ? t.foils * smooth((b.v - t.foilSpeed * 0.72) / (t.foilSpeed * 0.33)) : 0;
      b.lift += (lift - b.lift) * (dt > 0 ? 1 - Math.exp(-dt * 0.7) : 1);
      b.y = y + b.lift;
      if (b.mode === MODE.STATION && b.station) {
        // holding station: a slow drift about the place
        b.yaw += Math.sin(T * 0.021 + b.phase) * 0.05;
      }
      if (waves > 0 && b.v > 0.3 && !t.sup && d2 < (waves + t.length) * (waves + t.length)) {
        const dir = b.mode === MODE.ASTERN ? -1 : 1;
        const e = t.length * 0.46 * dir;
        _hull.length = t.length * 0.94;
        _hull.beam = t.beam;
        _hull.speed = b.v;
        _hull.strength = t.foils ? 1 - (0.6 * b.lift) / t.foils : 1;
        _hull.behind = dir > 0 ? this._behind : null;
        this._trailing = b;
        W.wakeTrail(b.id * 2 + (dir < 0 ? 1 : 0), b.x + b.hx * e, b.z + b.hz * e, b.hx * dir, b.hz * dir, _hull);
      }
      if (add && d2 < reach * reach && b.v > 0.35 && b.way - b.wakeAt > clamp(b.v * 0.22, 2.2, 4) && !t.sup) {
        const gap = clamp(b.v * 0.22, 2.2, 4);
        b.wakeAt = b.way;
        const up = t.foils ? b.lift / t.foils : 0;
        // half a gap ahead of the transom: the wash begins at the stern, not where the last puff was left
        const e = t.length * (0.49 - 0.1 * up) - gap * 0.6;
        const dir = b.mode === MODE.ASTERN ? -1 : 1;
        // (wide enough for the puffs to run into one trail behind a small fast boat)
        _wake.width = Math.max(t.beam * (1 - 0.35 * up), 1.75 * gap);
        _wake.speed = b.v;
        _wake.strength = Math.min(1, 0.28 + b.v / 6) * (1 - 0.25 * up);
        add(b.x - b.hx * e * dir, b.z - b.hz * e * dir, _wake);
      }
    }
  }
}

const _near = [];
const _wake = { width: 0, speed: 0, strength: 0 };
const _hull = { length: 0, beam: 0, speed: 0, strength: 0, behind: null };

/** Vessels without passengers for a landing. */
const SERVICE = new Set(['tug', 'cargo', 'meteor', 'catamaran', 'police', 'rescue', 'pilot', 'jetski']);

/** The open water the jet skis take. */
const JETS_ON = ['neva', 'neva-east', 'neva-lower', 'neva-upper', 'nevka', 'strelka', 'malaya-neva'];

/** Where a hydrofoil or a catamaran keeps in the river, a part of the room to the right of the middle. */
const RIGHT = 0.92;

/** Braking a boat plans with, m/s2: a big ship begins early. */
function brake(t) {
  if (t.foils) return 0.5; // (it falls off its foils and stops in 300 m)
  return t.length > 60 ? 0.045 : t.length > 25 ? 0.16 : t.length > 14 ? 0.24 : t.sup ? 0.6 : 0.5;
}

/** Does a guest of the river (the ships of Navy Day) lie in the way of a station on this day? */
const barred = (st, doy) => !!st.barred && doy >= st.barred[0] && doy <= st.barred[1];

/** What lies at a station of the flotilla: smaller ships by the bridge, the white motor ships behind. */
function pick(st) {
  const u = hashFloat(st.k, 21);
  return TYPES[st.rank === 0 || u < 0.72 ? (u < 0.3 ? 'fontanka' : 'neva') : 'banquet'];
}

/** Colours, name and seed of a boat. */
export function lookFor(t, rng) {
  const n = rng.int(0, Math.min(32, BOAT_NAMES.length) - 1);
  // (a hydrofoil and a cargo ship have names of their own)
  const name = n >= NAMES_METEOR[0] && n <= NAMES_CARGO[1] ? n - NAMES_METEOR[0] : n;
  const look = { hull: 0xf2f1ec, band: 0x1d3f8a, name, seed: rng.int(0, 1023), bits: 1, occupancy: 0.6, hiddenSeat: 0 };
  if (t.canal) {
    const L = CANAL_LIVERIES[rng.weighted(CANAL_LIVERIES.map((l) => l.w))];
    look.hull = L.hull;
    look.band = rng.pick(L.band);
  }
  if (t.id === 'rib') look.band = rng.pick([0x5a5e64, 0x3a3e44, 0xe86a1a, 0x22262a]);
  if (t.id === 'taxi') (look.hull = 0xf4f2ea), (look.band = 0xf2c21b);
  if (t.id === 'runabout') (look.hull = 0x7a3f1e), (look.band = 0xd8d0c0);
  if (t.id === 'neva') (look.hull = 0xf4f4f0), (look.band = rng.pick([0x1d3f8a, 0x1f5fa8, 0x1d6a4a]));
  if (t.id === 'banquet') (look.hull = rng.pick([0xf4f4f0, 0x1c2b4a, 0xf4f4f0])), (look.band = rng.pick([0xc9a54a, 0x1d3f8a, 0xb3262a]));
  if (t.id === 'meteor') (look.hull = 0xf0f0ec), (look.band = rng.pick([0x1f5fa8, 0x1d3f8a, 0xb3262a])), (look.name = rng.int(NAMES_METEOR[0], NAMES_METEOR[1]));
  if (t.id === 'tug') (look.hull = 0x161616), (look.band = 0xf0f0ec);
  if (t.id === 'cargo') (look.hull = rng.pick([0x5a1d1a, 0x161616, 0x1c2b4a])), (look.band = 0xf0f0ec), (look.name = rng.int(NAMES_CARGO[0], NAMES_CARGO[1]));
  if (t.id === 'catamaran') (look.hull = 0xf2f2ee), (look.band = rng.pick([0x1f5fa8, 0x1d3f8a, 0x1f8f9f]));
  if (t.id === 'police') (look.hull = 0x7c8d9b), (look.band = 0x1d3f8a);
  if (t.id === 'rescue') (look.hull = 0xe2571c), (look.band = 0xf0f0ec);
  if (t.id === 'pilot') (look.hull = 0x16222e), (look.band = 0xe2571c);
  if (t.id === 'jetski') (look.hull = rng.pick([0xf2f1ec, 0x1a1c1f, 0xd8341c, 0x1f5fa8, 0xf2c21b])), (look.band = rng.pick([0x1a1c1f, 0xd8341c, 0x7ac31f, 0xf2f1ec]));
  if (t.id === 'sup') (look.hull = rng.pick([0x2f9fb0, 0xf2f1ec, 0xe86a1a, 0x1f5fa8])), (look.band = rng.pick([0xf2f1ec, 0xf2c21b]));
  return look;
}

/**
 * A point for every 25 m of every navigable waterway, for the number of boats per km.
 * @param {import('./network.js').WaterNet} net
 */
export function waterwayPoints(net) {
  const names = [];
  const river = [];
  const x = [];
  const z = [];
  const name = [];
  net.edges.forEach((E, e) => {
    if (!net.navigable(e) || E.connector || !E.name) return;
    let k = names.indexOf(E.name);
    if (k < 0) {
      k = names.length;
      names.push(E.name);
      river.push(false);
    }
    if (E.w >= 90) river[k] = true;
    for (let s = 12.5; s < E.len; s += 25) {
      const p = net.pointAt(e, s);
      x.push(p.x);
      z.push(p.z);
      name.push(k);
    }
  });
  return { names, river, x: Float32Array.from(x), z: Float32Array.from(z), name: Uint8Array.from(name) };
}
