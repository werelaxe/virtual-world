/**
 * What some drivers do besides driving on (docs/style/life.md §3.1, §3.3): the washing trucks in echelon at night,
 * the snow ploughs, the kerb sweeper and the refuse truck in the early morning, the fire engine, the red
 * sightseeing bus, and the vans and taxis that stop at the kerb with their hazard lights on.
 *
 * Pure, part of `TrafficSim` (sim.js), which asks it:
 *
 * ```js
 * const roles = new Roles(sim, seed);
 * roles.step(dt);                 // sends the visitors that are due, keeps an echelon together
 * roles.enter(car);               // a car drives onto a new stretch: does it have business there?
 * const gap = roles.haltGap(car, dt);   // room before the spot where it halts (0: it stands there), or Infinity
 * const next = roles.straightOn(car, de);   // where a machine that keeps to its street goes, -1 when it ends
 * ```
 *
 * A vehicle that halts or crawls is marked in the occupancy register (`occupancy.halt`), so that whoever comes up
 * behind knows that there is nothing to wait for and pulls out into the next lane (`TrafficSim._pass`, and the
 * buses in transit/sim.js).
 *
 * The visitors come in out of sight on the way that leads past the player, more often than one night in one street
 * would really see them (the real echelon passes once): who walks for ten minutes at the right hour meets one.
 */
import { Rng, seedFrom } from '../../core/rng.js';
import { DE, EDGE } from '../nav/const.js';
import { BODY, BODY_INDEX, LIVERY, pickRoleVehicle } from '../vehicles/catalog.js';
import { streetTier } from './clock.js';
import { stopGrid, nearStop, parkingRows } from './parked.js';

/** `car.role`. */
export const ROLE = Object.freeze({ NONE: 0, WASH: 1, PLOUGH: 2, SWEEP: 3, REFUSE: 4, TOUR: 5, FIRE: 6 });

/**
 * The visitors: `when(k)` with `k = { h, day, snow (falling), cover (fresh, on the roadway), rain }`; `every` seconds between two
 * (min, max); `n` vehicles side by side but staggered, on a carriageway of at least `lanes` lanes; `v` their speed.
 */
export const VISITS = Object.freeze([
  // life.md §3.3: 23:00-07:00 in echelon of 2-3 at 15-25 km/h; not in the frost, nor in the rain
  { id: 'washers', body: 'washer', role: ROLE.WASH, n: [2, 3], lanes: 2, tiers: 'AB', v: 5.4, every: [200, 420], when: (k) => (k.h >= 23 || k.h < 7) && k.day >= 100 && k.day <= 300 && k.cover < 0.1 && k.rain < 0.15 },
  // at midday in the heat one alone
  { id: 'washer', body: 'washer', role: ROLE.WASH, n: [1, 1], lanes: 2, tiers: 'AB', v: 5.0, every: [700, 1300], when: (k) => k.h >= 12 && k.h < 16 && k.day >= 152 && k.day <= 243 && k.rain < 0.05 },
  // the same trucks with a blade, while it snows and until the roadway is clear again, day and night
  { id: 'ploughs', body: 'plough', role: ROLE.PLOUGH, n: [2, 3], lanes: 2, tiers: 'AB', v: 6.2, every: [180, 380], when: (k) => k.snow > 0.15 || k.cover > 0.35 },
  { id: 'sweeper', body: 'sweeper', role: ROLE.SWEEP, n: [1, 1], lanes: 2, tiers: 'AB', v: 2.4, every: [240, 480], kerb: true, when: (k) => k.h >= 5 && k.h < 9 && k.day >= 90 && k.day <= 320 && k.cover < 0.1 },
  { id: 'refuse', body: 'refuse', role: ROLE.REFUSE, n: [1, 1], lanes: 1, tiers: 'BC', v: 9, every: [150, 320], when: (k) => k.h >= 6 && k.h < 9 },
  // every 30 min in season, 50-60 min out of it (a line has two directions and several streets are in reach)
  { id: 'tour', body: 'citytour', role: ROLE.TOUR, n: [1, 1], lanes: 1, tiers: 'AB', v: 10, every: [500, 900], slow: 1.9, when: (k) => k.h >= 9 && k.h < 20 },
  { id: 'fire', body: 'firetruck', role: ROLE.FIRE, n: [1, 1], lanes: 1, tiers: 'AB', v: 0, every: [2400, 5400], urgent: true, when: () => true },
]);

/** The vehicles of an echelon follow each other at this distance, metres. */
const STAGGER = 13;
/** The first visitor of a session comes after this many seconds at the earliest. */
const FIRST = [25, 90];
/** A spot to come in from lies this far before the player, metres. */
const COME_MIN = 75;
/** Halting vans: not closer to a stop than this, nor to each other; so many at once near the player. */
const HALT_STOP = 62;
const HALT_APART = 110;
const HALT_MAX = 3;
/** ... and not within these metres of the start of a stretch and of its stop line. */
const HALT_FROM = 14;
const HALT_TO = 48;
/** A car that stands at the kerb leaves this much between its side and the kerb (or the row parked there), metres ... */
const HALT_SIDE = 0.35;
/** ... but moves no further out of its lane's middle than this. */
const HALT_IN = 2;
/** ... and this far before the spot, metres, it shows that it is about to. */
const HALT_SHOW = 28;

const _s = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };

export class Roles {
  /** @param {import('./sim.js').TrafficSim} sim @param {number|string} seed */
  constructor(sim, seed) {
    this.sim = sim;
    this.rng = new Rng(seedFrom('traffic-roles', seed));
    /** Switch: visitors come (the setting `traffic.service`). */
    this.on = true;
    this.due = VISITS.map((v) => this.rng.range(FIRST[0], FIRST[1]) + (v.urgent ? v.every[0] : 0));
    /** Echelons on the road: `{ cars, serials, v }`. */
    this.groups = [];
    this.stops = null;
    this._stopsDone = false;
    this._k = { h: 12, day: 172, snow: 0, cover: 0, rain: 0 };
    /** Counters: visitors sent by kind, halts begun. */
    this.stats = { halts: 0, sent: Object.fromEntries(VISITS.map((v) => [v.id, 0])) };
  }

  /* ---------------------------------------------------------------------------------------- visitors */

  step(dt) {
    const sim = this.sim;
    const w = sim.weather;
    const k = this._k;
    k.h = sim.hour;
    k.day = sim.dayOfYear;
    k.snow = w.snow;
    k.cover = w.cover || 0;
    k.rain = w.rain;
    if (this.on && sim.density > 0) {
      for (let i = 0; i < VISITS.length; i++) {
        const v = VISITS[i];
        if (!v.when(k) || (v.urgent && !sim.urgent)) continue;
        this.due[i] -= dt;
        if (this.due[i] > 0) continue;
        if (this.send(v)) {
          const slow = v.slow && (k.day < 121 || k.day > 273) ? v.slow : 1;
          this.due[i] = this.rng.range(v.every[0], v.every[1]) * slow;
        } else this.due[i] = 3;
      }
    }
    for (let i = this.groups.length - 1; i >= 0; i--) if (!this._keep(this.groups[i])) this.groups.splice(i, 1);
  }

  /**
   * Send a visitor in now. @param {Object|string} v one of `VISITS` or its id
   * @returns {boolean} whether there was a spot out of sight on a street that suits it
   */
  send(v) {
    if (typeof v === 'string') v = VISITS.find((x) => x.id === v);
    const sim = this.sim;
    const g = sim.g;
    const r = this.rng;
    const body = BODY[BODY_INDEX[v.body]];
    const de = this._comeFrom(v, body);
    if (de < 0) return false;
    const lanes = Math.min(v.n[0] + (r.next() < 0.5 && v.n[1] > v.n[0] ? 1 : 0), g.deLanes[de]);
    const s0 = Math.min(g.stopS(de) - 5, this._spotS);
    const cars = [];
    for (let q = 0; q < lanes; q++) {
      // the first keeps to the middle of the street, each of the others one lane further to the kerb
      const lane = v.kerb || lanes === 1 ? (v.role === ROLE.TOUR || v.kerb ? g.carLanes(de) - 1 : Math.min(g.carLanes(de) - 1, 0)) : q;
      const s = s0 - q * STAGGER;
      if (s - body.L < g.laneStart(de) || !sim._roomAt(de, lane, s, body.L, body.W)) continue;
      const look = pickRoleVehicle(r, v.body, { dayOfYear: sim.dayOfYear, wetness: sim.wetness });
      const c = sim._addCar(de, lane, s, look);
      c.role = v.role;
      c.straight = v.role !== ROLE.REFUSE;
      c.main = v.role === ROLE.TOUR || v.role === ROLE.FIRE;
      c.vCap = v.v;
      c.keepLane = lanes > 1 || !!v.kerb || v.role === ROLE.WASH;
      c.urgent = !!v.urgent;
      if (v.urgent) {
        c.T *= 0.6;
        c.aMax = 1.6;
      }
      if (v.kerb) {
        c.offTo = Math.max(0, g.deLaneW[de] / 2 - body.W / 2 - 0.2);
        sim.occ.halt[c.id] = 2;
      }
      c.v = Math.min(5, sim._vmax(c));
      c.cur.report(sim.occ, c.id, c.v);
      if (sim.onSpawn) sim.onSpawn(c);
      cars.push(c);
    }
    if (!cars.length) return false;
    if (cars.length > 1) this.groups.push({ cars, serials: cars.map((c) => c.serial), v: v.v });
    this.stats.sent[v.id]++;
    return true;
  }

  /**
   * The stretch from which a visitor comes in: out of sight, driving towards the player and past them rather than
   * a street away. Sets `_spotS`. @returns {number} directed edge, -1 none now
   */
  _comeFrom(v, body) {
    const sim = this.sim;
    const g = sim.g;
    let best = -1;
    let bestQ = Infinity;
    const need = body.L + (v.n[0] - 1) * STAGGER + 8;
    for (let i = 0; i < sim._candN; i++) {
      const de = sim._candDe[i];
      const e = de >> 1;
      if (g.carLanes(de) < v.lanes || !v.tiers.includes(streetTier(g, e))) continue;
      const a = g.laneStart(de);
      const b = g.stopS(de) - 5;
      if (b - a < need || sim._gateClosed(de) || g.edgeFlags[e] & (EDGE.TUNNEL | EDGE.PRIVATE | EDGE.GATED)) continue;
      if (v.kerb && this.onRoute(de)) continue; // no bus is held up behind a sweeper
      const s = b - Math.min(10, (b - a - need) * 0.5);
      g.sample(de, s, 0, _s, 1);
      const dx = sim.cx - _s.x;
      const dz = sim.cz - _s.z;
      const ahead = dx * _s.hx + dz * _s.hz;
      const side = Math.abs(dx * _s.hz - dz * _s.hx);
      if (ahead < COME_MIN || ahead > sim.effRadius * 1.15) continue;
      // (the nearest line to the player wins, and on it the farther spot, with some chance)
      const q = side + (ahead < 130 ? 25 : 0) + this.rng.next() * 40;
      if (q >= bestQ) continue;
      if (sim.isVisible && sim.isVisible(_s.x, _s.y, _s.z) && !sim._hidden(_s.x - (_s.hx * body.L) / 2, _s.y, _s.z - (_s.hz * body.L) / 2, _s.hx, _s.hz, body.L)) continue;
      best = de;
      bestQ = q;
      this._spotS = s;
    }
    return best;
  }

  /** Keep an echelon together: who has fallen back drives faster, the first waits. @returns {boolean} still one */
  _keep(p) {
    const n = p.cars.length;
    let first = null;
    let lag = 0;
    let rank = 0;
    for (let i = 0; i < n; i++) {
      const c = p.cars[i];
      if (c.id < 0 || c.serial !== p.serials[i]) continue;
      if (!first) {
        first = c;
        continue;
      }
      rank++;
      const behind = (first.fx - c.fx) * c.hx + (first.fz - c.fz) * c.hz - STAGGER * rank;
      c.vCap = p.v * Math.max(0.35, Math.min(1.5, 1 + behind * 0.05));
      if (behind > lag) lag = behind;
    }
    if (!first) return false;
    first.vCap = p.v * (lag > 12 ? 0.55 : 1);
    return rank > 0;
  }

  /** The way on along the street from the end of `de`: the least turn, the same name first; -1 when none fits. */
  straightOn(c, de) {
    const g = this.sim.g;
    const node = g.endNode(de);
    const name = g.edgeName[de >> 1];
    let best = -1;
    let bestQ = 1.15;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      const f = g.deFlags[o];
      if (o === (de ^ 1) || !(f & DE.DRIVE) || !(f & DE.PUBLIC) || g.carLanes(o) <= 0) continue;
      if (g.edgeFlags[o >> 1] & (EDGE.PRIVATE | EDGE.GATED)) continue;
      const q = Math.abs(g.turn(de, o)) - (g.edgeName[o >> 1] === name ? 0.5 : 0) + (this.sim._gateClosed(o) ? 2 : 0);
      if (q < bestQ) {
        bestQ = q;
        best = o;
      }
    }
    return best;
  }

  /* ------------------------------------------------------------------------------------------ halting */

  /** Is the directed edge on the route of a bus or a trolleybus? */
  onRoute(de) {
    if (!this._route) {
      const g = this.sim.g;
      this._route = new Uint8Array(g.edgeCount * 2);
      const t = this.sim.nav.transit;
      for (const r of (t && t.routes) || []) if (r.graph === 'streets') for (const run of r.runs) for (const d of run.des) this._route[d] = 1;
    }
    return this._route[de] === 1;
  }

  /** A car has driven onto a new stretch: a van with a parcel, a taxi with a passenger may halt on it. */
  enter(c) {
    if (c.haltDe >= 0 || c.urgent || c.leaving || !this.sim.halts) return;
    const h = this.sim.hour;
    let p = 0;
    let t0 = 0;
    let t1 = 0;
    const lv = c.look.livery;
    if (c.role === ROLE.REFUSE) {
      p = 0.7;
      t0 = 22;
      t1 = 50;
    } else if (c.role !== ROLE.NONE) return;
    else if (lv === LIVERY.PARCEL || lv === LIVERY.POST) {
      if (h < 8 || h >= 21) return;
      p = 0.35;
      t0 = 120;
      t1 = 360;
    } else if (lv === LIVERY.TAXI_CITY || lv === LIVERY.TAXI_YELLOW || lv === LIVERY.TAXI_STICKER) {
      p = 0.06;
      t0 = 14;
      t1 = 40;
    } else if (c.cls >= 1 && h >= 6 && h < 13 && BODY[c.type].cls !== 'bus' && BODY[c.type].id !== 'minivan') {
      p = 0.1;
      t0 = 120;
      t1 = 300;
    }
    if (p === 0 || this.rng.next() >= p) return;
    this.haltOn(c, this.rng.range(t0, t1));
  }

  /**
   * Make car `c` halt for `seconds` at the kerb of the stretch it is on, where that is in nobody's way for good:
   * another lane beside it, no bus lane, no stop, crossing or junction near, not many of them.
   * @returns {boolean}
   */
  haltOn(c, seconds) {
    const sim = this.sim;
    const g = sim.g;
    const cur = c.cur;
    const de = cur.de;
    if (cur.onConn) return false;
    const e = de >> 1;
    const lanes = g.carLanes(de);
    const alone = lanes < 2;
    // a one-lane street is blocked only for moments, and only by the refuse truck before the peak
    if (alone && !(c.role === ROLE.REFUSE && sim.hour < 8)) return false;
    if (g.busLane(de) || g.edgeBridge[e] || g.edgeFlags[e] & (EDGE.TUNNEL | EDGE.PASSAGE | EDGE.ROUNDABOUT) || (sim._drawT && sim._gateFactor(de) !== 1)) return false;
    const s0 = Math.max(g.laneStart(de) + HALT_FROM + c.L, cur.s + 12 + (c.v * c.v) / 2.5);
    const s1 = g.stopS(de) - HALT_TO;
    if (s1 < s0) return false;
    const s = this.rng.range(s0, s1);
    g.sample(de, s, g.laneOffset(de, lanes - 1), _s, 1);
    if (!this._stopsDone) {
      this._stopsDone = true;
      this.stops = stopGrid(sim.nav.transit);
    }
    if (nearStop(this.stops, _s.x, _s.z, HALT_STOP)) return false;
    let n = 0;
    for (const o of sim.cars) {
      if (o.haltDe < 0) continue;
      n++;
      if (Math.hypot(o.fx - _s.x, o.fz - _s.z) < HALT_APART) return false;
    }
    if (n >= HALT_MAX) return false;
    // nor among or behind cars that stand there for good (a wedding, traffic/parked.js): he would never get out
    let held = false;
    const occ = sim.occ;
    occ.forEachOn(de, (id) => {
      if (occ.halt[id] === 2 && occ.s[id] > cur.s && occ.s[id] - occ.len[id] < s + HALT_APART) held = true;
    });
    if (held) return false;
    c.haltDe = de;
    c.haltLane = lanes - 1;
    c.haltS = s;
    // to the kerb where no cars are parked, to the edge of the lane beside a parked row
    const side = de & 1 ? -1 : 1;
    let edge = g.edgeWidth[e] / 2 - g.laneOffset(de, lanes - 1);
    for (const row of parkingRows(g, e)) if (row.side === side && !row.half) edge = g.deLaneW[de] / 2;
    c.haltIn = Math.min(HALT_IN, Math.max(0, Math.max(edge, g.deLaneW[de] / 2) - c.W / 2 - HALT_SIDE));
    c.haltFor = alone ? Math.min(25, seconds) : seconds;
    c.halt = 0;
    return true;
  }

  /** Room before the spot where the car halts (0 while it stands there); Infinity when it has no such spot. */
  haltGap(c, dt) {
    if (c.haltDe < 0) return Infinity;
    const sim = this.sim;
    const cur = c.cur;
    if (cur.onConn || cur.de !== c.haltDe) {
      this.moveOff(c);
      return Infinity;
    }
    if (c.halt > 0) {
      c.halt -= dt;
      if (c.halt > 0) return 0;
      this.moveOff(c);
      return Infinity;
    }
    const d = c.haltS - cur.s;
    if (d < -1.5 || (d < 16 && cur.lane !== c.haltLane)) {
      this.moveOff(c); // it did not get to the kerb in time
      return Infinity;
    }
    c.offTo = d < HALT_SHOW ? c.haltIn : 0;
    // the indicator is on: those behind keep the room to pull out, or pass already (who only closes up to a
    // halted van like to any car in front is too near to get round it, and so is everybody behind him)
    if (d < HALT_SHOW && cur.lane === c.haltLane) sim.occ.halt[c.id] = 1;
    if (d < 1.6 && c.v < 0.3) {
      c.halt = c.haltFor;
      sim.occ.halt[c.id] = 2;
      this.stats.halts++;
    }
    return Math.max(0, d);
  }

  /** The halt is over (or given up). */
  moveOff(c) {
    c.haltDe = -1;
    c.halt = 0;
    c.offTo = 0;
    if (c.id >= 0) this.sim.occ.halt[c.id] = 0;
    if (!c.cur.onConn && c.cur.next >= 0) this.sim._planLane(c);
  }
}
