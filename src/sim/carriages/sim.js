/**
 * The carriage service of the centre (life.md §5.4): stands at the stops of `city.json` `sim.carriages.stops`
 * with carriages waiting at the kerb, rides that leave a stand every 10-20 minutes in season on a short loop
 * around the nearest landmarks or on the long route of the operator, along real streets (never Nevsky), in the
 * right-hand lane at a walk or a trot, stopping at red lights with the horse at the stop line, giving way at
 * junctions and to people on the crossings, queueing behind cars and registering in the shared occupancy so
 * that cars queue behind them; hours, season and weather decide whether they are out at all.
 *
 * Pure simulation (no three.js): the system (src/sim/carriages.js) draws `carriage.t` (turnout.js) and handles
 * the player's ride and the sound.
 *
 * ```js
 * const sim = new CarriageSim(nav, { stops: [{ name, x, z }], grand: [{ x, z, name }], seed: 1 });
 * sim.setFleet(8);
 * sim.reset(env);                                         // fill the stands, some already on a ride
 * sim.update(dt, env, { x, z, simRadius: 600, canSpawn: (x, z) => true, walker: { x, z } | null });
 * for (const c of sim.carriages) if (c.state !== STATE.OFF) draw(c.t);
 * sim.nearestWaiting(x, z, 4);  sim.depart(c, { rider: true });  sim.halt(c);
 * ```
 * A carriage's front reference is the NOSE of its horse(s): the lane cursor runs there, so it stops with the
 * horse at the stop line; the horses' middle is `NOSE` behind it and the front axle trails the horses at the
 * hitch length, the body trails the front axle (turnout.js).
 */
import { LaneCursor } from '../nav/cursor.js';
import { createSample } from '../nav/graph.js';
import { createLeaderInfo, createBlockInfo } from '../nav/occupancy.js';
import { NODE, LIGHT, MOVER, CLASS_RANK } from '../nav/const.js';
import { parkingRows } from '../traffic/parked.js';
import { CarriageRouter, createPath } from './route.js';
import { standRules } from './routes.js';
import { Turnout } from './turnout.js';
import { pickTurnout, rand } from './catalog.js';
import { TYPES } from './vehicles.js';

/** What a carriage is doing. */
export const STATE = Object.freeze({ OFF: 0, WAIT: 1, DRIVE: 2 });
/** Kinds of ride. */
export const RIDE = Object.freeze({ LOOP: 0, GRAND: 1, MOVE: 2, HOME: 3 });

/** From the middle of the horse(s) to the nose, metres. */
export const NOSE = 1.35;
/** Spacing of the places at a stand, metres (a turnout is 6.7-7.1 long). */
export const SLOT = 8.6;
/** Metres over which a carriage pulls out from the kerb, or in to it. */
const PULL = 14;
/** Driving: standstill gap, headway (s), acceleration and comfortable braking (m/s2). */
const S0 = 2.5;
const T_HEAD = 1.5;
const A_MAX = 0.6;
const B_COMF = 1.0;
/** Speed through a turn, m/s (a walk). */
const V_TURN = 1.6;
/** Seconds stood for a junction before going anyway (a deadlock breaker). */
const PATIENCE = 25;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Are carriages out now? Hours 11-23 in summer (to 01:00 in the White Nights, 25 May - 17 July), 12-20 in winter
 * (November - March); none in rain heavier than drizzle or below -15 C (life.md §5.4).
 * @param {{time?: number, dayOfYear?: number, rain?: number, temperature?: number}} env
 */
export function onDuty(env) {
  const doy = env.dayOfYear || 172;
  const h = env.time !== undefined ? env.time : 13;
  const winter = isWinter(doy);
  const white = doy >= 145 && doy <= 198;
  const open = winter ? 12 : 11;
  const close = winter ? 20 : white ? 25 : 23;
  const hh = h < 6 ? h + 24 : h;
  if (hh < open || hh >= close) return false;
  if ((env.rain || 0) > 0.35) return false;
  if (env.temperature !== undefined && env.temperature < -15) return false;
  return true;
}

/** November to March. */
export function isWinter(doy) {
  return doy < 91 || doy > 304;
}

/** The right-hand lane a carriage keeps to (the kerb lane unless it is a bus lane). */
export function rightLane(g, de) {
  return Math.max(0, g.carLanes(de) - 1);
}

/**
 * Lateral position of a carriage standing at the right kerb of `de`, metres right of the centre line: the
 * parking strip where there is one, else the edge of the carriageway.
 */
export function kerbOffset(g, de, lane) {
  const e = de >> 1;
  const fwd = (de & 1) === 0;
  for (const row of parkingRows(g, e)) {
    if (row.yard || row.half || row.side !== (fwd ? 1 : -1)) continue;
    return fwd ? row.offset : -row.offset;
  }
  const w = g.edgeWidth[e] > 0 ? g.edgeWidth[e] : g.deLanes[de] * 6;
  return Math.max(g.laneOffset(de, lane) + 0.6, w / 2 - 0.95);
}

/** Metres along `de` of the point of its edge nearest to (x, z). */
function projectS(g, de, x, z) {
  const e = de >> 1;
  let best = Infinity;
  let bs = 0;
  for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
    const ax = g.vx[v];
    const az = g.vz[v];
    const dx = g.vx[v + 1] - ax;
    const dz = g.vz[v + 1] - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = clamp(t, 0, 1);
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) {
      best = d;
      bs = g.vs[v] + Math.sqrt(l2) * t;
    }
  }
  return de & 1 ? g.edgeLen[e] - bs : bs;
}

/**
 * Lay out a stand near a stop: a row of `n` places at the right kerb of the nearest suitable street (allowed for
 * carriages, straight enough, room to pull in behind and out in front), quiet streets preferred.
 * @param {CarriageRouter} router
 * @param {{name: string, x: number, z: number}} stop
 * @param {number} n places
 * @returns {{de: number, lane: number, kerb: number, s: number[], x: number[], z: number[], yaw: number[], dist: number}|null}
 */
export function findStand(router, stop, n) {
  const g = router.graph;
  const rules = standRules(stop.name);
  const q = new Int32Array(2048);
  const a = createSample();
  const b = createSample();
  let best = null;
  let bestScore = Infinity;
  for (const R of [70, 140, 220, 320]) {
    const m = g.edgesInRadius(stop.x, stop.z, R, q, 1);
    for (let i = 0; i < m; i++) {
      const e = q[i];
      if (!router.allowed[e]) continue;
      if (rules.street && g.nameOf(e) !== rules.street) continue;
      for (const de of [2 * e, 2 * e + 1]) {
        if (!router.allowedDe(de)) continue;
        const lane = rightLane(g, de);
        const kerb = kerbOffset(g, de, lane);
        const sMin = g.laneStart(de) + 18 + (n - 1) * SLOT;
        const sMax = g.laneEnd(de) - 8;
        if (sMax < sMin) continue;
        const s = clamp(projectS(g, de, stop.x, stop.z) + (SLOT * (n - 1)) / 2 + 3, sMin, sMax);
        // straight along the row
        g.sample(de, s, kerb, a, 0);
        g.sample(de, s - (n - 1) * SLOT - 7, kerb, b, 0);
        if (a.hx * b.hx + a.hz * b.hz < 0.92) continue;
        g.sample(de, s - ((n - 1) * SLOT) / 2 - 3, kerb, b, 0);
        let score = Math.hypot(b.x - stop.x, b.z - stop.z);
        const rank = CLASS_RANK[g.className(e)] || 3;
        if (rank >= 6) score += 25;
        if (score < bestScore) {
          bestScore = score;
          best = { de, lane, kerb, sFront: s, dist: score };
        }
      }
    }
    if (best && bestScore < R) break;
  }
  if (!best) return null;
  const out = { de: best.de, lane: best.lane, kerb: best.kerb, dist: best.dist, s: [], x: [], z: [], y: [], yaw: [] };
  for (let k = 0; k < n; k++) {
    const s = best.sFront - k * SLOT;
    g.sample(best.de, s, best.kerb, a, 1);
    out.s.push(s);
    out.x.push(a.x);
    out.z.push(a.z);
    out.y.push(a.y);
    out.yaw.push(Math.atan2(a.hx, a.hz));
  }
  return out;
}

/** Copy a path (growing the target when needed). */
function copyPath(from, to) {
  if (to.des.length < from.count) {
    to.des = new Int32Array(from.des.length);
    to.via = new Uint8Array(from.des.length);
  }
  to.des.set(from.des.subarray(0, from.count));
  to.count = from.count;
  to.length = from.length;
  to.cost = from.cost;
}

const _sm = createSample();
const _lead = createLeaderInfo();
const _info = createLeaderInfo();
const _block = createBlockInfo();
const _h = [0, 0];

/**
 * @typedef {Object} Carriage
 * @property {number} id @property {number} seed
 * @property {number} state `STATE.*` @property {number} home stand index @property {number} slot place at the stand
 *   (-1 none) @property {number} target stand it drives to (-1 none) @property {number} kind `RIDE.*`
 * @property {Turnout} t the turnout (poses for drawing) @property {LaneCursor} cur
 * @property {number} v m/s @property {boolean} live simulated in full (near the player)
 * @property {boolean} rider the player rides it @property {number} passengers others on board
 */

export class CarriageSim {
  /**
   * @param {Object} nav `ctx.world.nav`
   * @param {{stops: {name: string, x: number, z: number}[], grand?: {x: number, z: number, name: string}[], seed?: number,
   *   ground?: (x: number, z: number, y: number) => number}} opts
   */
  constructor(nav, opts) {
    this.nav = nav;
    this.g = nav.streets;
    this.occ = nav.occupancy;
    this.signals = nav.signals;
    this.router = new CarriageRouter(this.g, nav.signals);
    this.seed = opts.seed || 1;
    this.groundFn = opts.ground || null;
    this.time = 0;
    /** @type {Carriage[]} */
    this.carriages = [];
    this.fleet = 8;
    this._tmp = createPath();
    this._best = createPath(256);
    this.stands = [];
    for (const stop of opts.stops || []) {
      const rules = standRules(stop.name);
      const n = Math.max(1, rules.wait[1]);
      const lay = findStand(this.router, stop, n);
      if (!lay) continue;
      this.stands.push({
        name: stop.name,
        label: rules.label || stop.name,
        /** The stop of city.json (the places are `x`, `z`, `s`, `yaw` of the layout). */
        cx: stop.x,
        cz: stop.z,
        rules,
        ...lay,
        /** Who stands at each place (`Carriage` or null), and who is on the way to it. */
        at: new Array(n).fill(null),
        reserved: new Array(n).fill(null),
        /** Places in use this season. */
        open: n,
        nextDepart: 0,
        nextHome: 0,
        /** A far point where the carriages go at the end of the day (their stables, out of the centre). */
        homeDe: -1,
      });
    }
    // the long ride's waypoints, snapped to streets
    this.grand = [];
    for (const w of opts.grand || []) {
      const de = this.router.snap(w.x, w.z, 160);
      if (de >= 0) this.grand.push({ de, name: w.name });
    }
    this.stats = { departures: 0, arrivals: 0, routeFails: 0, redStops: 0, routeMs: 0 };
    this._warm = false;
  }

  /** Number of carriages in the city (the setting); takes effect at the next `reset`. */
  setFleet(n) {
    this.fleet = Math.max(0, Math.min(16, Math.round(n)));
  }

  /* ------------------------------------------------------------------------------------- the fleet */

  /**
   * Fill the stands and send some carriages on a ride already, so that the city looks as if the day had been
   * going on. Removes everything there was.
   */
  reset(env) {
    for (const c of this.carriages) this._unregister(c);
    this.carriages.length = 0;
    for (const st of this.stands) {
      st.at.fill(null);
      st.reserved.fill(null);
    }
    if (!this.stands.length) return;
    const winter = isWinter(env.dayOfYear || 172);
    for (const st of this.stands) st.open = Math.max(1, Math.min(st.at.length, st.rules.wait[winter ? 3 : 1]));
    // carriages per home stand: in proportion to the places, the first stand (Palace Square) first
    const caps = this.stands.map((st) => st.open);
    const sum = caps.reduce((p, x) => p + x, 0);
    const homes = caps.map((c) => Math.floor((c * this.fleet) / sum));
    let left = this.fleet - homes.reduce((p, x) => p + x, 0);
    const order = caps.map((c, i) => [((c * this.fleet) / sum) % 1, i]).sort((p, q) => q[0] - p[0] || p[1] - q[1]);
    for (let j = 0; left > 0; j = (j + 1) % order.length, left--) homes[order[j][1]]++;
    const r = rand(this.seed * 7.31 + (env.dayOfYear || 172));
    const duty = onDuty(env);
    let id = 0;
    const season = { snow: (env.snowCover || 0) > 0.3, winter };
    const st0open = this.stands.length ? this.stands[0].open : 0;
    for (let k = 0; k < this.stands.length; k++) {
      for (let j = 0; j < homes[k]; j++) {
        const seed = (this.seed * 1000 + id * 97.13 + k * 13.7) % 9973;
        const c = this._make(id++, seed, k, season);
        this.carriages.push(c);
        if (!duty) continue;
        // the first stand starts with two waiting, so that one of them leaves soon and one stays
        const first = k === 0 && j < 2 && st0open > 1;
        if ((first || r() < 0.6) && this._freePlace(k) >= 0) this._toPlace(c, k, this._freePlace(k));
        else if (!this._spawnOnRide(c, r(), null)) {
          const p = this._freePlace(k);
          if (p >= 0) this._toPlace(c, k, p);
        }
      }
    }
    // staggered first departures: one leaves Palace Square within half a minute, the other stands follow one
    // after another, so that soon after a reset some carriages are on the move near the centre
    this.stands.forEach((st, k) => {
      st.nextDepart = this.time + (k === 0 ? 8 + r() * 14 : 40 + 45 * k + r() * 90);
    });
    this._duty = duty;
    this._warm = true;
  }

  _make(id, seed, home, season) {
    const spec = pickTurnout(seed, season);
    const c = {
      id,
      seed,
      spec,
      t: new Turnout(spec),
      state: STATE.OFF,
      home,
      slot: -1,
      target: -1,
      kind: RIDE.LOOP,
      cur: new LaneCursor(this.g),
      path: createPath(64),
      k: 0,
      v: 0,
      a: 0,
      occ: -1,
      live: false,
      rider: false,
      passengers: 0,
      halting: false,
      haltT: 0,
      pull0: 0,
      pullD: 0,
      pullLen: PULL,
      pullIn: 0,
      arriveS: -1,
      commitDe: -1,
      stall: 0,
      trot: false,
      trotT: 0,
      // per carriage: its horse's walk and trot (life.md §5.2: 1.5-1.8 and 3.0-3.6 m/s)
      vWalk: 1.5 + 0.3 * rand(seed + 3)(),
      vTrot: 3.0 + 0.6 * rand(seed + 5)(),
      // where its nose is, and the front axle (for the trailer)
      x: 0,
      y: 0,
      z: 0,
      hx: 0,
      hz: 1,
      ax: 0,
      az: 0,
      // shuffle up the rank at a stand
      shuffle: -1,
      sAt: 0,
      waitT: 0,
      red: false,
      rng: rand(seed + 11),
      ground: null,
    };
    c.ground = (x, z) => this._ground(x, z, c.y);
    c.cur.ahead = (cur) => {
      if (c.k + 1 < c.path.count && cur.de === c.path.des[c.k]) {
        const nx = c.path.des[c.k + 1];
        cur.setNext(nx, rightLane(this.g, nx));
      }
    };
    return c;
  }

  _ground(x, z, y) {
    if (!this.groundFn) return y;
    const h = this.groundFn(x, z, y + 1);
    return Number.isFinite(h) && Math.abs(h - y) < 3 ? h : y;
  }

  /** First free place at the back of the queue of a stand (-1 when full). */
  _freePlace(k) {
    const st = this.stands[k];
    let last = -1;
    for (let i = 0; i < st.open; i++) if (st.at[i] || st.reserved[i]) last = i;
    return last + 1 < st.open ? last + 1 : -1;
  }

  /** Put a carriage at a place of a stand, standing. */
  _toPlace(c, k, i) {
    const st = this.stands[k];
    this._unregister(c);
    if (c.slot >= 0 && c.target >= 0) {
      const t = this.stands[c.target];
      if (t.reserved[c.slot] === c) t.reserved[c.slot] = null;
    }
    c.state = STATE.WAIT;
    c.home = k;
    c.slot = i;
    c.target = -1;
    st.at[i] = c;
    st.reserved[i] = null;
    c.sAt = st.s[i];
    c.v = 0;
    c.passengers = 0;
    c.halting = false;
    c.waitT = 0;
    c.shuffle = -1;
    this._noseAt(c, st.de, st.s[i], st.kerb);
    this._placeTurnout(c);
  }

  /** Nose position from a point on a directed edge (no cursor). */
  _noseAt(c, de, s, off) {
    this.g.sample(de, s, off, _sm, 1);
    c.x = _sm.x;
    c.y = _sm.y;
    c.z = _sm.z;
    c.hx = _sm.hx;
    c.hz = _sm.hz;
  }

  /** Lay the turnout straight behind its nose. */
  _placeTurnout(c) {
    const hitch = c.t.T.hitch;
    const hx = c.x - c.hx * NOSE;
    const hz = c.z - c.hz * NOSE;
    c.ax = hx - c.hx * hitch;
    c.az = hz - c.hz * hitch;
    c.t.place(c.ax, c.az, Math.atan2(c.hx, c.hz), c.ground);
  }

  /** The front unit follows the nose: horses at `NOSE` behind it, the front axle trails them at the hitch. */
  _follow(c, dt) {
    const hitch = c.t.T.hitch;
    const hx = c.x - c.hx * NOSE;
    const hz = c.z - c.hz * NOSE;
    let dx = hx - c.ax;
    let dz = hz - c.az;
    let d = Math.hypot(dx, dz);
    if (d < 1e-6 || d > hitch * 2) {
      dx = c.hx;
      dz = c.hz;
      d = 1;
    }
    c.ax = hx - (dx / d) * hitch;
    c.az = hz - (dz / d) * hitch;
    if (dt > 0) c.t.update(dt, c.ax, c.az, Math.atan2(dx, dz), c.v, c.ground);
  }

  /* --------------------------------------------------------------------------------------- the rides */

  /**
   * Plan a ride from directed edge `fromDe` (the carriage's path is replaced). `kind`: a loop around the stand,
   * the long route, a move to another stand, or home for the night.
   * @returns {boolean}
   */
  _plan(c, fromDe, kind) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const ok = this._planInner(c, fromDe, kind);
    if (typeof performance !== 'undefined') this.stats.routeMs += performance.now() - t0;
    if (!ok) this.stats.routeFails++;
    return ok;
  }

  _planInner(c, fromDe, kind) {
    const R = this.router;
    const path = c.path;
    const home = this.stands[c.home];
    path.count = 0;
    if (!R.route(fromDe, fromDe, path)) return false;
    let final = -1;
    let finalDe = -1;
    if (kind === RIDE.HOME) {
      if (home.homeDe < 0) home.homeDe = this._stable(home);
      finalDe = home.homeDe;
      if (finalDe < 0) return false;
      if (!R.extend(path, finalDe, this._tmp)) return false;
    } else {
      if (kind === RIDE.GRAND && this.grand.length) {
        for (const w of this.grand) R.extend(path, w.de, this._tmp);
        final = c.home;
      } else if (kind === RIDE.MOVE) {
        const options = [];
        for (let k = 0; k < this.stands.length; k++) if (k !== c.home && this._freePlace(k) >= 0) options.push(k);
        if (!options.length) return this._planInner(c, fromDe, RIDE.LOOP);
        final = options[Math.floor(c.rng() * options.length)];
        // by way of a landmark on the way
        this._loopLegs(c, path, home, 1);
      } else {
        final = c.home;
        // a short loop of 10-15 minutes (life.md §5.4): of a few tries, the one nearest 1.9 km
        const best = this._best;
        best.count = 0;
        let bestErr = Infinity;
        for (let tries = 0; tries < 5 && bestErr > 300; tries++) {
          path.count = 1;
          path.des[0] = fromDe;
          path.length = this.g.edgeLen[fromDe >> 1];
          this._loopLegs(c, path, home, 2, 170 + 150 * c.rng());
          if (!R.extend(path, home.de, this._tmp)) continue;
          const err = Math.abs(path.length - 1900) + (path.length < 900 ? 2000 : 0);
          if (err < bestErr) {
            bestErr = err;
            copyPath(path, best);
          }
        }
        if (!best.count) return false;
        copyPath(best, path);
      }
      const st = this.stands[final];
      if (!R.extend(path, st.de, this._tmp)) return false;
      if (path.length < 150) return false;
      finalDe = st.de;
      // a place at the stand, at the back of the queue
      const p = this._freePlace(final);
      if (c.target >= 0 && c.slot >= 0 && this.stands[c.target].reserved[c.slot] === c) this.stands[c.target].reserved[c.slot] = null;
      c.target = final;
      c.slot = p;
      if (p >= 0) st.reserved[p] = c;
    }
    c.kind = kind;
    c.k = 0;
    c.arriveS = -1;
    return path.count > 0 && path.des[path.count - 1] === finalDe;
  }

  /** Waypoints `rad` metres from a stand in a random direction (`legs` of them), appended to the path. */
  _loopLegs(c, path, st, legs, rad = 250 + 200 * c.rng()) {
    const R = this.router;
    const th = c.rng() * Math.PI * 2;
    for (let j = 0; j < legs; j++) {
      const a = th + j * 1.25;
      for (let tries = 0; tries < 3; tries++) {
        const r = rad * (1 - tries * 0.25);
        const de = R.snap(st.cx + Math.cos(a) * r, st.cz + Math.sin(a) * r, 100);
        if (de < 0) continue;
        if (R.extend(path, de, this._tmp)) break;
        if (R.allowedDe(de ^ 1) && R.extend(path, de ^ 1, this._tmp)) break;
      }
    }
  }

  /** A street 900 m or so out of the centre from a stand, where its carriages go for the night. */
  _stable(st) {
    // away from the city origin (the centre), the way the stand lies from it
    let dx = st.cx;
    let dz = st.cz;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    for (const r of [900, 700, 500, 300]) {
      const de = this.router.snap(st.cx + dx * r + 300 * dz, st.cz + dz * r - 300 * dx, 150);
      if (de >= 0) return de;
    }
    return -1;
  }

  /** Spawn a carriage somewhere along a ride (`u` 0..1 of the way), where `canSpawn` allows. */
  _spawnOnRide(c, u, canSpawn) {
    const st = this.stands[c.home];
    const kind = this.grand.length && c.home === 0 && c.rng() < 0.3 ? RIDE.GRAND : RIDE.LOOP;
    if (!this._plan(c, st.de, kind)) return false;
    const n = c.path.count;
    if (n < 4) return false;
    const k = clamp(Math.floor(1 + u * (n - 3)), 1, n - 2);
    const de = c.path.des[k];
    const s = this.g.laneStart(de) + (this.g.laneEnd(de) - this.g.laneStart(de)) * (0.2 + 0.6 * c.rng());
    this.g.sample(de, s, 0, _sm, 0);
    if (canSpawn && !canSpawn(_sm.x, _sm.z)) {
      this._release(c);
      return false;
    }
    c.k = k;
    c.cur.place(de, rightLane(this.g, de), s);
    c.cur.offset = 0;
    c.pull0 = 0;
    c.pullIn = 0;
    c.state = STATE.DRIVE;
    c.passengers = 1 + Math.floor(c.rng() * 2);
    c.v = c.vWalk;
    this._sync(c);
    this._placeTurnout(c);
    return true;
  }

  /** Give back a reserved place. */
  _release(c) {
    if (c.target >= 0 && c.slot >= 0) {
      const st = this.stands[c.target];
      if (st.reserved[c.slot] === c) st.reserved[c.slot] = null;
    }
    c.target = -1;
    c.slot = -1;
  }

  /**
   * Send a waiting carriage off on a ride.
   * @param {Carriage} c
   * @param {{rider?: boolean, kind?: number}} [o] `rider`: the player is on board
   * @returns {boolean}
   */
  depart(c, o = {}) {
    if (c.state !== STATE.WAIT) return false;
    const st = this.stands[c.home];
    const slot = c.slot;
    const s = c.sAt;
    // leave the place first, so that the ride can come back to the same stand
    st.at[slot] = null;
    c.slot = -1;
    const kind = o.kind !== undefined ? o.kind : this._pickKind(c);
    if (!this._plan(c, st.de, kind)) {
      st.at[slot] = c;
      c.slot = slot;
      return false;
    }
    const g = this.g;
    c.cur.place(st.de, st.lane, s);
    c.pull0 = st.kerb - g.laneOffset(st.de, st.lane);
    c.cur.offset = c.pull0;
    c.pullD = 0;
    // a carriage standing just ahead: turn out sharply
    c.pullLen = slot > 0 && st.at[slot - 1] ? 6 : PULL;
    c.pullIn = 0;
    c.state = STATE.DRIVE;
    c.rider = !!o.rider;
    c.passengers = o.rider ? (c.rng() < 0.5 ? 1 : 0) : kind === RIDE.HOME ? 0 : 1 + Math.floor(c.rng() * 2);
    c.commitDe = -1;
    c.stall = 0;
    c.v = 0;
    c.trot = false;
    this.stats.departures++;
    return true;
  }

  _pickKind(c) {
    const r = c.rng();
    if (this.grand.length && c.home === 0 && r < 0.3) return RIDE.GRAND;
    if (r > 0.88 && this.stands.length > 1) return RIDE.MOVE;
    return RIDE.LOOP;
  }

  /** Ask the driver to pull up at the kerb (the rider wants to get off). */
  halt(c) {
    if (c.state === STATE.DRIVE) c.halting = true;
  }

  /** The waiting carriage nearest to a point within `r` metres (null none). */
  nearestWaiting(x, z, r) {
    let best = null;
    let bd = r;
    for (const c of this.carriages) {
      if (c.state !== STATE.WAIT) continue;
      // the step is beside the body: measure to the middle of the turnout
      c.t.centre(_h);
      const d = Math.hypot(_h[0] - x, _h[1] - z);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  /* ----------------------------------------------------------------------------------------- update */

  /**
   * @param {number} dt seconds
   * @param {Object} env `ctx.env` (time, dayOfYear, rain, temperature, snowCover)
   * @param {{x: number, z: number, simRadius?: number, canSpawn?: (x: number, z: number) => boolean,
   *   walker?: {x: number, z: number}|null}} view the player (`walker`: on foot, cars and carriages stop for them)
   */
  update(dt, env, view) {
    if (!this._warm) this.reset(env);
    this.time += dt;
    const duty = onDuty(env);
    const winter = isWinter(env.dayOfYear || 172);
    for (const st of this.stands) st.open = Math.max(1, Math.min(st.at.length, st.rules.wait[winter ? 3 : 1]));
    const canSpawn = view.canSpawn || (() => true);
    const R = view.simRadius || 600;
    // the stands: departures, the queue moving up, the end of the day
    for (let k = 0; k < this.stands.length; k++) {
      const st = this.stands[k];
      if (duty) {
        if (this.time >= st.nextDepart) {
          const front = this._front(st);
          // keep one waiting at a stand of more than one place
          let waiting = 0;
          for (const c of st.at) if (c) waiting++;
          let gone = false;
          if (front && (waiting > 1 || st.open === 1 || st.rules.wait[winter ? 2 : 0] === 0)) {
            gone = !!this.depart(front);
          }
          const u = rand(this.seed + k + this.time)();
          // nobody could leave (the last one waiting, or no route): look again in a minute or two
          st.nextDepart = this.time + (gone ? (600 + 600 * u) * (st.open === 1 ? 1.5 : 1) : 60 + 60 * u);
        }
      } else if (this.time >= st.nextHome) {
        // the end of the day: one after another they leave (or vanish when nobody sees them)
        st.nextHome = this.time + 20 + 40 * rand(this.seed + k * 3 + this.time)();
        const front = this._front(st);
        if (front) {
          if (canSpawn(front.x, front.z)) this._off(front);
          else if (!this.depart(front, { kind: RIDE.HOME })) this._off(front);
        }
      }
    }
    for (const c of this.carriages) {
      if (c.state === STATE.OFF) {
        // back on duty: appear at the home stand (or on a ride) where nobody sees it happen
        if (duty && c.rng() < dt * 0.2) {
          const season = { snow: (env.snowCover || 0) > 0.3, winter };
          if (c.spec.type === 2 && !season.snow) this._respec(c, season);
          const p = this._freePlace(c.home);
          const st = this.stands[c.home];
          if (p >= 0 && canSpawn(st.x[p], st.z[p])) this._toPlace(c, c.home, p);
          else if (p < 0) this._spawnOnRide(c, c.rng(), canSpawn);
        }
        continue;
      }
      const d = Math.hypot(c.x - view.x, c.z - view.z);
      const live = d < R || c.rider;
      if (c.state === STATE.WAIT) {
        this._wait(c, dt, live);
        continue;
      }
      if (live !== c.live) {
        c.live = live;
        if (live) {
          this._register(c);
          this._placeTurnout(c);
        } else this._unregister(c);
      }
      this._drive(c, dt, env, view);
    }
    this._duty = duty;
  }

  /** The carriage at the front of a stand's queue. */
  _front(st) {
    for (let i = 0; i < st.at.length; i++) if (st.at[i] && st.at[i].shuffle < 0 && !st.at[i].rider) return st.at[i];
    return null;
  }

  _off(c) {
    this._unregister(c);
    if (c.state === STATE.WAIT) {
      const st = this.stands[c.home];
      if (st.at[c.slot] === c) st.at[c.slot] = null;
    }
    this._release(c);
    c.state = STATE.OFF;
    c.slot = -1;
    c.v = 0;
    c.live = false;
    c.rider = false;
  }

  _respec(c, season) {
    c.spec = pickTurnout(c.seed, season);
    c.t = new Turnout(c.spec);
  }

  _register(c) {
    if (c.occ >= 0) return;
    c.occ = this.occ.add(MOVER.CARRIAGE, c.t.length, c.spec.n === 2 ? 2.2 : 1.8);
  }

  _unregister(c) {
    if (c.occ < 0) return;
    this.occ.remove(c.occ);
    c.occ = -1;
  }

  /** A waiting carriage: horses at rest, the queue moving up when a place in front frees. */
  _wait(c, dt, live) {
    const st = this.stands[c.home];
    c.waitT += dt;
    c.live = live;
    if (c.shuffle < 0 && c.slot > 0 && !st.at[c.slot - 1] && !st.reserved[c.slot - 1] && !c.rider && c.waitT > 4) {
      st.at[c.slot] = null;
      c.slot--;
      st.at[c.slot] = c;
      c.shuffle = c.slot;
    }
    let v = 0;
    if (c.shuffle >= 0) {
      const left = st.s[c.shuffle] - c.sAt;
      v = Math.min(1.2, Math.sqrt(Math.max(0, 2 * 0.4 * left)), c.v + 0.5 * dt);
      const ds = Math.min(left, v * dt);
      c.sAt += ds;
      if (left - ds < 0.02) {
        c.sAt = st.s[c.shuffle];
        c.shuffle = -1;
        c.waitT = 0;
        v = 0;
      }
      this._noseAt(c, st.de, c.sAt, st.kerb);
    }
    c.v = v;
    if (live) this._follow(c, dt);
  }

  /** Where the cursor is: the nose. */
  _sync(c) {
    c.cur.sample(_sm, 1);
    c.x = _sm.x;
    c.y = _sm.y;
    c.z = _sm.z;
    c.hx = _sm.hx;
    c.hz = _sm.hz;
  }

  _drive(c, dt, env, view) {
    const g = this.g;
    const cur = c.cur;
    const last = c.k === c.path.count - 1;
    // the final street of the ride: where to stop (the place at the stand, or the end of the way home)
    if (last && c.arriveS < 0 && !cur.onConn) this._arrival(c);
    let v = c.v;
    let a;
    let hard = Infinity;
    if (c.live) {
      const vmax = this._cruise(c, dt);
      a = v <= vmax ? A_MAX * (1 - Math.pow(v / Math.max(vmax, 0.3), 4)) : -Math.min(0.8, v - vmax);
      const aFree = a;
      if (c.occ >= 0 && cur.leader(this.occ, c.occ, Math.max(40, v * 6), _lead)) {
        a = Math.min(a, aFree + this._idm(v, _lead.gap - 0.5, _lead.speed));
        hard = Math.min(hard, _lead.gap - 0.6);
      }
      const dStop = this._stopDistance(c);
      if (dStop < Infinity) {
        a = Math.min(a, aFree + this._idm(v, dStop + S0 * 0.8, 0));
        hard = Math.min(hard, dStop);
      }
      // the player on foot in front of the horses
      const w = view.walker;
      if (w) {
        const dx = w.x - c.x;
        const dz = w.z - c.z;
        const along = dx * c.hx + dz * c.hz;
        const side = Math.abs(dx * c.hz - dz * c.hx);
        if (along > -0.5 && along < 14 && side < 1.6) {
          a = Math.min(a, aFree + this._idm(v, Math.max(0, along - 0.8) + S0 * 0.5, 0));
          hard = Math.min(hard, Math.max(0, along - 1.0));
        }
      }
      // a turn ahead: at a walk
      if (!cur.onConn && cur.next >= 0 && Math.abs(g.turn(cur.de, cur.next)) > 0.45 && v > V_TURN) {
        a = Math.min(a, -(v * v - V_TURN * V_TURN) / (2 * Math.max(1, cur.toEnd())));
      }
    } else {
      // far from the player: a steady pace, no lights, nobody else
      const vmax = 0.5 * (c.vWalk + c.vTrot);
      a = clamp((vmax - v) * 0.5, -1, A_MAX);
    }
    // arriving: stop at the place
    if (c.arriveS >= 0 && cur.de === c.path.des[c.path.count - 1] && !cur.onConn) {
      const left = c.arriveS - cur.s;
      a = Math.min(a, this._idm(v, Math.max(0, left) + S0, 0) + A_MAX);
      hard = Math.min(hard, Math.max(0, left));
    }
    if (c.halting) {
      // pull up: a gentle stop within a few metres
      a = Math.min(a, -Math.max(0.5, (v * v) / 8));
    }
    if (a < -3) a = -3;
    let v2 = Math.max(0, v + a * dt);
    let ds = 0.5 * (v + v2) * dt;
    if (hard < Infinity) {
      const lim = Math.max(0, hard);
      if (ds > lim) {
        ds = lim;
        v2 = Math.min(v2, lim / Math.max(dt, 1e-3));
      }
    }
    c.a = dt > 0 ? (v2 - v) / dt : 0;
    c.v = v2;
    if (v2 < 0.3) c.stall += dt;
    else c.stall = 0;
    // next street of the route
    if (!cur.onConn && cur.next < 0 && c.k + 1 < c.path.count && cur.de === c.path.des[c.k]) {
      const nx = c.path.des[c.k + 1];
      cur.setNext(nx, rightLane(g, nx));
    }
    const prevDe = cur.de;
    if (ds > 0) cur.advance(ds);
    if (cur.de !== prevDe) {
      // joined the next street of the path
      let k = c.k;
      while (k < c.path.count && c.path.des[k] !== cur.de) k++;
      c.k = k < c.path.count ? k : c.path.count - 1;
      c.commitDe = -1;
      // keep right on a street of several lanes
      const rl = rightLane(g, cur.de);
      if (cur.lane !== rl) cur.changeLane(rl, 30);
    }
    // round cars that stand in the kerb lane (a wedding, a van with its hazard lights on), and back beyond them
    if (c.occ >= 0 && !cur.onConn && cur.shift === 0 && c.arriveS < 0 && c.pull0 === 0) {
      const rl = rightLane(g, cur.de);
      const held = rl > 0 && this.occ.leader(cur.de, rl, cur.s - c.t.length, c.occ, _info) && _info.gap < c.t.length + 22 && this.occ.halt[_info.id] === 2;
      const to = held ? rl - 1 : rl;
      const room = held ? _info.gap - c.t.length : 20;
      if (to !== cur.lane && room > 2 && !(this.occ.leader(cur.de, to, cur.s - c.t.length - 14, c.occ, _info) && _info.gap < c.t.length + 18)) cur.changeLane(to, Math.max(5, Math.min(9, room)));
    }
    // pull out from the kerb, pull in to it
    if (c.pull0 !== 0) {
      c.pullD += ds;
      cur.offset = c.pull0 * (1 - smooth(0, c.pullLen, c.pullD));
      if (c.pullD >= c.pullLen) {
        c.pull0 = 0;
        cur.offset = 0;
      }
    }
    if (c.arriveS >= 0 && c.pullIn !== 0 && cur.de === c.path.des[c.path.count - 1] && !cur.onConn) {
      cur.offset = c.pullIn * smooth(c.arriveS - PULL - 2, c.arriveS - 1, cur.s);
    }
    this._sync(c);
    if (c.occ >= 0) cur.report(this.occ, c.occ, c.v);
    if (c.live) this._follow(c, dt);
    // arrived?
    if (c.arriveS >= 0 && cur.de === c.path.des[c.path.count - 1] && !cur.onConn && c.arriveS - cur.s < 0.05 && c.v < 0.05) this._arrived(c);
    else if (c.k >= c.path.count - 1 && c.arriveS < 0 && !cur.onConn && cur.toEnd() < 0.5 && c.v < 0.05) this._arrived(c);
    // a halt for the rider: stood long enough, go on
    if (c.halting && c.v < 0.05) c.haltT += dt;
  }

  /** Free speed now: trot on a clear stretch, walk near junctions, on squares and among people. */
  _cruise(c, dt) {
    const g = this.g;
    const cur = c.cur;
    let trot = true;
    if (cur.onConn || c.pull0 !== 0 || c.arriveS >= 0 || c.halting) trot = false;
    else {
      const e = cur.de >> 1;
      const rank = CLASS_RANK[g.className(e)] || 3;
      if (rank <= 2) trot = false;
      const toEnd = cur.toEnd();
      const node = g.endNode(cur.de);
      if (toEnd < 35 && (g.degree(node) >= 3 || g.nodeFlags[node] & NODE.CROSSING)) trot = false;
      if (cur.s - g.laneStart(cur.de) < 10) trot = false;
      if (c.occ >= 0 && cur.leader(this.occ, c.occ, 35, _info) && _info.speed < 3) trot = false;
    }
    // walk at once; trot only after a few clear seconds
    if (!trot) {
      c.trot = false;
      c.trotT = 0;
    } else if (!c.trot) {
      c.trotT += dt;
      if (c.trotT > 3) c.trot = true;
    }
    return c.trot ? c.vTrot : c.vWalk;
  }

  /** The IDM interaction term for an obstacle `gap` metres ahead moving at `vl`. */
  _idm(v, gap, vl) {
    const dv = v - vl;
    const sStar = S0 + Math.max(0, v * T_HEAD + (v * dv) / (2 * Math.sqrt(A_MAX * B_COMF)));
    const s = Math.max(gap, 0.05);
    return -A_MAX * (sStar / s) * (sStar / s);
  }

  /**
   * Distance to where the horse must stand for the junction ahead: red light, people on the crossing, the right
   * of way of others, no room beyond (Infinity when it may go). As the cars do (traffic/sim.js).
   */
  _stopDistance(c) {
    const g = this.g;
    const cur = c.cur;
    const red = c.red;
    c.red = false;
    if (cur.onConn) return Infinity;
    const de = cur.de;
    const dStop = cur.toStop();
    const v = c.v;
    if (dStop > Math.max(40, (v * v) / (2 * B_COMF) + 20)) return Infinity;
    const nx = cur.next;
    if (nx < 0) return c.arriveS >= 0 ? Infinity : Math.max(0, cur.toEnd());
    // past the stop line (or unable to stop for an amber): it goes on across
    if (dStop < 0) c.commitDe = de;
    if (c.commitDe === de) return Infinity;
    const sig = this.signals;
    const occ = this.occ;
    const st = sig ? sig.vehicle(de) : LIGHT.NONE;
    if (st === LIGHT.RED || st === LIGHT.RED_AMBER || (st === LIGHT.AMBER && (v * v) / (2 * B_COMF * 1.4) < dStop)) {
      if (!red) this.stats.redStops++;
      c.red = true;
      return dStop;
    }
    if (st === LIGHT.AMBER) c.commitDe = de;
    const node = g.endNode(de);
    if (occ.pedsCrossing(de, nx) > 0) return dStop;
    if (st === LIGHT.NONE && g.nodeFlags[node] & NODE.CROSSING && occ.pedsWaiting(de, nx) > 0) return dStop;
    if (c.occ >= 0 && g.degree(node) >= 3 && c.stall < PATIENCE) {
      const eta = Math.max(0, cur.toEnd()) / Math.max(v, 1.5);
      if (occ.junctionBlocked(c.occ, de, nx, eta, _block)) return dStop;
    }
    // room for the whole turnout beyond the junction
    if (c.occ >= 0 && c.stall < PATIENCE * 1.5 && occ.leader(nx, cur.nextLane, -1e6, c.occ, _info)) {
      const limit = _info.gap - 1e6 - 1 + (_info.speed * _info.speed) / 6;
      if (limit - g.laneStart(nx) < c.t.length + 0.3) return dStop;
    }
    return Infinity;
  }

  /** On the last street of the ride: where to stop. */
  _arrival(c) {
    const g = this.g;
    const de = c.cur.de;
    if (c.kind === RIDE.HOME) {
      c.arriveS = Math.max(c.cur.s, g.laneEnd(de) - 2);
      c.pullIn = 0;
      return;
    }
    let st = c.target >= 0 ? this.stands[c.target] : null;
    if (st && st.de === de) {
      if (c.slot < 0 || st.reserved[c.slot] !== c) {
        const p = this._freePlace(c.target);
        if (p >= 0) {
          c.slot = p;
          st.reserved[p] = c;
        } else c.slot = -1;
      }
      if (c.slot >= 0 && st.s[c.slot] - c.cur.s > 4) {
        c.arriveS = st.s[c.slot];
        c.pullIn = st.kerb - g.laneOffset(de, c.cur.lane);
        return;
      }
    }
    // no place (or too late for it): another loop
    this._release(c);
    if (!this._plan(c, de, this._duty === false ? RIDE.HOME : RIDE.LOOP)) {
      st = null;
      c.arriveS = g.laneEnd(de) - 2;
      c.kind = RIDE.HOME;
    }
  }

  _arrived(c) {
    this.stats.arrivals++;
    if (c.kind === RIDE.HOME || c.slot < 0 || c.target < 0) {
      if (c.rider) return; // the rider gets off first (the system ends the ride)
      this._off(c);
      return;
    }
    const k = c.target;
    const i = c.slot;
    const st = this.stands[k];
    this._unregister(c);
    c.state = STATE.WAIT;
    c.home = k;
    c.target = -1;
    st.at[i] = c;
    st.reserved[i] = null;
    c.sAt = st.s[i];
    c.v = 0;
    c.passengers = 0;
    c.waitT = 0;
    c.shuffle = -1;
    c.halting = false;
    c.arriveS = -1;
    c.pullIn = 0;
    c.cur.offset = 0;
    this._noseAt(c, st.de, st.s[i], st.kerb);
    if (!this._duty) this._off(c);
  }

  /** Remove everything from the occupancy register. */
  dispose() {
    for (const c of this.carriages) this._unregister(c);
  }

  /** Numbers for the overlay and the tests. */
  counts() {
    let waiting = 0;
    let moving = 0;
    let live = 0;
    for (const c of this.carriages) {
      if (c.state === STATE.WAIT) waiting++;
      else if (c.state === STATE.DRIVE) moving++;
      if (c.state !== STATE.OFF && c.live) live++;
    }
    return { carriages: this.carriages.length, waiting, moving, live, stands: this.stands.length, ...this.stats };
  }
}

export { TYPES };
