/**
 * `TransitSim`: the buses, trolleybuses and trams that run near the player on the real routes of nav.vwz.
 * Pure of three.js and of the DOM (the tests run it in node on the baked city).
 *
 * - **Spawning** follows the timetables of schedule.js: the nominal vehicles of every route whose nominal
 *   position falls in the part of the route within `radius` of the player are created, out of sight (except
 *   right after a start or a teleport), never closer than half a headway to another vehicle of the route and
 *   never on top of anything in the occupancy register. They are removed when they leave the area (out of
 *   sight) or the end of the route.
 * - **Driving**: a `LaneCursor` follows the route's run, edge after edge (buses and trolleybuses in the kerb
 *   lane, moving to the inside lane for left turns; trams on the track). The front reference point (front axle
 *   or front bogie) is the cursor; the trail (trail.js) carries the sections. The speed is the largest that
 *   lets the vehicle stop in time for every obstacle at the mode's comfortable braking (life.md §4.5): the next
 *   stop, a red or amber light, a blocked junction, pedestrians on the crossing, the vehicle ahead (occupancy
 *   register, both own and the cars'), the player on foot in its path, and curves (lateral acceleration).
 * - **Stops**: every stop of the route. The vehicle stands with its front axle 1 m past the stop point (pulled
 *   back out of a junction), the doors open 1.5 s after standstill, dwell 15-25 s (longer on Nevsky), the doors
 *   close, it leaves. Buses pull in to the kerb, trolleybuses less (they stay under the wires).
 * - **Registers**: buses and trolleybuses report to `nav.occupancy` (cars queue behind them); trams to
 *   `nav.tramOccupancy` and, where the track runs in the roadway, to `nav.occupancy` on the lane they are on,
 *   on every lane while they stand at a stop without a platform (cars wait while people cross to the doors).
 *
 * ```js
 * const sim = new TransitSim(nav, { seed, isVisible: (x, y, z, r) => bool });
 * sim.setArea(px, pz, 1000); sim.setPlayer(px, py, pz, onFoot); sim.setClock(hours, frequency, capacity);
 * sim.step(dt);
 * for (const v of sim.vehicles) v.pose, v.door, v.state, v.route, v.stopK ...
 * ```
 */
import { LaneCursor, EV_JOINED, EV_HELD } from '../nav/cursor.js';
import { MOVER, LIGHT } from '../nav/const.js';
import { createLeaderInfo, createBlockInfo } from '../nav/occupancy.js';
import { TransitVehicle, DoorPerson } from './draw.js';
import { MOTION, MODELS, WIRE, pickModel, destinationOf } from './catalog.js';
import { headwayAt, phaseOf, departuresIn, corridorCrowding, AVG_SPEED, serviceAt } from './schedule.js';
import { mulberry32, hash32, hashString } from '../../core/rng.js';
import { wrapAngle } from './trail.js';
import { OnRoad } from '../traffic/onroad.js';
import { depthOf, probeHits } from '../traffic/probe.js';
import { createConnection } from '../nav/graph.js';
import { createPath } from '../nav/route.js';
import { theCity } from '../../cities/index.js';

/** Vehicle states. */
export const STATE = Object.freeze({ DRIVE: 0, DWELL: 1, END: 2 });

/** Why a vehicle is slower than it wants to be (for the overlay and the tests). */
export const WHY = Object.freeze({ NONE: 0, STOP: 1, LIGHT: 2, JUNCTION: 3, PEDS: 4, LEADER: 5, PLAYER: 6, CURVE: 7, END: 8, BRIDGE: 9 });
/** Walkers on a carriageway the vehicles look at in one step, at most. */
const WALKERS = 192;

/** A car slower than this will not be off the rails when the tram is there, m/s. */
const CAR_CREEPS = 1.5;
/** Metres it takes off the width of its flanks (its nose keeps its own) for cars that stand beside its way. */
const SLIM = 0.7;
/** ... and in the middle of a junction, where it does not drive straight on. */
const CAR_TURNS = 3.5;
/** Seconds a tram or a bus waits before a car in its way, then it goes on (against a lock of the two). */
const CAR_GIVE_UP = 45;

/** Metres the front axle stands past the stop point. */
const STOP_AHEAD = 1.0;
/** Seconds between the spawn passes. */
const SPAWN_EVERY = 1.0;
/** Samples of the route polylines for the spawn windows, metres apart. */
const ROUTE_STEP = 25;
/** Extra distance beyond the area before a vehicle is taken away. */
const KEEP = 160;

const _S = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _W = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _P = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _T = new Float64Array(8);
const _pos = { index: 0, de: -1, s: 0 };
/** How far before a turn a bus begins to look for its lane, metres. */
const LANE_AHEAD = 150;

/** Seconds a bus stands before a turn it cannot make from its lane, then it turns from there all the same ... */
const HELD_MAX = 25;
/** How far a vehicle drives on after its last stop, metres: through the loop and back along the line. */
const ONWARD = 2500;
/** The start of the way back is looked for within this distance of the last stop, metres. */
const LOOP_REACH = 900;
/** No vehicle turns by more than this at a junction, radians. */
const SHARP = 2.45;
/** A finished vehicle that cannot drive on is taken away after so many seconds, even in view, from this distance. */
const END_WAIT = 20;
const END_FAR = 130;
/** ... and for how many of them the cars behind it are asked to let it in. */
const ASK_FOR = 9;

const _lead = createLeaderInfo();
const _lead2 = createLeaderInfo();
const _block = createBlockInfo();
const _hit = { de: -1, lane: 0, s: 0, dist: 0, offset: 0 };

/** A live vehicle of the service. */
export class ServiceVehicle extends TransitVehicle {
  constructor(mi, seed) {
    super(mi, seed);
    /** @type {Object} nav transit route */
    this.route = null;
    this.ri = -1;
    this.run = 0;
    /** index of the cursor's edge in `run.des` */
    this.idx = 0;
    /** @type {LaneCursor} */
    this.cur = null;
    this.occ = null;
    this.id = -1;
    /** tram: id in the street register (-1 none) */
    this.sid = -1;
    this.streetDe = -1;
    this.streetS = 0;
    this.streetLane = 0;
    this.key = 0;
    this.n = 0;
    this.v = 0;
    this.state = STATE.DRIVE;
    this.why = WHY.NONE;
    /** next stop index (global), -1 none */
    this.stopK = -1;
    /** metres along the run where the front axle stands at `stopK` */
    this.stopAt = 0;
    this.dwell = 0;
    this.stood = 0;
    this.busy = false;
    this.platform = true;
    this.servedK = -1;
    this.stall = 0;
    this.commitDe = -1;
    /** it stands or crawls and asks to be let into the lane beside it: -1 left, 1 right, 0 no (`TrafficSim._gatherBig`) */
    this.asks = 0;
    /** seconds it has stood waiting for the lane its turn is made from */
    this.held = 0;
    this.pull = 0;
    this.pullTarget = 0;
    this.runS = 0;
    this.headingX = 0;
    this.headingZ = -1;
    this.curveAt = 0;
    this.vCurve = 99;
    this.vCurve2 = 99;
    this.bellAt = 0;
    this.visible = false;
    this.age = 0;
    /** sound and UI events of this frame: bit 1 doors open, 2 doors close, 4 bell, 8 brake hiss, 16 arrived, 32 left */
    this.events = 0;
    /** offset of the wire line (kerb lane) relative to the current lane, metres right */
    this.wireOff = 0;
    this.people = [new DoorPerson(), new DoorPerson(), new DoorPerson(), new DoorPerson()];
    this.boardTimer = 0;
    /** stops served (global indices, the last 64) and where along the run the vehicle appeared */
    this.served = [];
    this.runS0 = 0;
    /** the gate edge of a drawbridge whose barrier came down too close in front to stop (it drives on over) */
    this.gatePass = -1;
    /** its last stop is behind it: it drives on to the loop and is taken away once it is out of sight */
    this.done = false;
    /** seconds it has stood where it is, whatever the reason, not counting the stops */
    this.halted = 0;
  }

  /** Metres of the front (bumper) ahead of the cursor. */
  get frontRef() {
    return this.def.frontRef;
  }
}

/** Area callback object (no allocation per query). */
export class TransitSim {
  /**
   * @param {Object} nav `ctx.world.nav` or `createNav(...)`
   * @param {{seed?: number, isVisible?: (x: number, y: number, z: number, r: number) => boolean}} [opts]
   */
  constructor(nav, opts = {}) {
    this.nav = nav;
    this.transit = nav.transit;
    this.streets = nav.streets;
    this.tram = nav.tram;
    this.signals = nav.signals || null;
    this.occStreets = nav.occupancy;
    this.occTram = nav.tramOccupancy;
    /** Drawbridges (nav/draw.js): a bus or a tram stops at the line before the barrier of a raised bridge. */
    this.draw = nav.draw || null;
    this.seed = opts.seed || 1;
    this.isVisible = opts.isVisible || (() => false);
    /** @type {ServiceVehicle[]} */
    this.vehicles = [];
    this.cx = 0;
    this.cz = 0;
    this.radius = 1000;
    this.hours = 13;
    this.frequency = 1;
    this.capacity = 40;
    this.time = 0;
    this.clock0 = 13 * 3600;
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.onFoot = false;
    /**
     * The walkers of the city, when there are any (the crowd of src/sim/people: `cap, mode, x, y, z, key1, key2,
     * hx, hz, v` per agent, `key1 >= 0 || key2 >= 0` on a carriageway). A bus or a tram brakes for anybody on
     * the carriageway in front of it, whatever the crossing registry says.
     */
    this.walkers = null;
    /**
     * The moving cars (`TrafficSim`: `cars` with `x, y, z, bx, bz, L, W, v`), when there are any. A bus follows them
     * by the register of its lane; the tram bed of an avenue is no lane, and a car of a queue that reaches back
     * across the rails stands on another street: a tram looks for it with its own eyes (`_carGap`).
     * @type {{cars: Array<Object>}|null}
     */
    this.traffic = null;
    this._wx = new Float32Array(WALKERS);
    this._wz = new Float32Array(WALKERS);
    this._wvx = new Float32Array(WALKERS);
    this._wvz = new Float32Array(WALKERS);
    this._wn = 0;
    this._near = [];
    this._nose = { x: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._body = { x: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._now = { x: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._other = { x: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._carV = 0;
    this._carId = -1;
    this._conn = createConnection();
    /** the player is riding this vehicle (it keeps it alive) */
    this.ridden = null;
    this._spawnAt = 0;
    this._fill = true;
    this._done = new Map();
    this._live = new Map();
    this.stats = { spawned: 0, removed: 0, blockedSpawns: 0, candidates: 0, stopsServed: 0 };
    const routes = this.transit ? this.transit.routes : [];
    this.crowd = this.transit ? corridorCrowding(this.transit) : new Int32Array(0);
    // route polylines for the spawn windows
    this._poly = routes.map((r) => this._polyline(r));
    this._cand = [];
    this._busyName = new Map();
    /** routes with a run drawn out beyond its last stop, by "route:run" (`_onward`) */
    this._onwardOf = new Map();
  }

  /** Samples of a route every ROUTE_STEP metres: [u, x, z, ...] and its bounding box. */
  _polyline(r) {
    const pts = [];
    let base = 0;
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < r.runs.length; k++) {
      const run = r.runs[k];
      for (let s = 0; s <= run.length; s += ROUTE_STEP) {
        this.transit.sample(r, k, s, 0, _S, 0);
        pts.push(base + s, _S.x, _S.z);
        if (_S.x < minX) minX = _S.x;
        if (_S.x > maxX) maxX = _S.x;
        if (_S.z < minZ) minZ = _S.z;
        if (_S.z > maxZ) maxZ = _S.z;
      }
      base += run.length;
    }
    return { pts: new Float32Array(pts), minX, minZ, maxX, maxZ, length: base };
  }

  /** Centre and radius of the simulated area. */
  setArea(x, z, radius) {
    if (Math.hypot(x - this.cx, z - this.cz) > 400) this._fill = true;
    this.cx = x;
    this.cz = z;
    this.radius = radius;
  }

  /**
   * Would somebody stepping off the kerb at (x0, z0) towards (x1, z1) walk into a bus or a tram on the first
   * three metres: its body, or where a moving one is within a second and a half? (`occupancy.bodyNear`)
   */
  stepInto(x0, z0, x1, z1) {
    let dx = x1 - x0;
    let dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 1e-3) return false;
    const k = Math.min(len, 3) / len;
    dx *= k;
    dz *= k;
    const list = this.vehicles;
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      const hx = v.headingX;
      const hz = v.headingZ;
      const ox = x0 - (v.trail.x[v.trail.head] + hx * v.def.frontRef);
      const oz = z0 - (v.trail.z[v.trail.head] + hz * v.def.frontRef);
      if (ox > 45 || ox < -45 || oz > 45 || oz < -45) continue;
      // one that stands for people is no obstacle to them (else the two could wait for each other)
      if (v.why === WHY.PEDS && v.v < 0.3) continue;
      // in the frame of the front section: 0 at the front bumper, the body behind it
      const pa = ox * hx + oz * hz;
      const ps = oz * hx - ox * hz;
      const da = dx * hx + dz * hz;
      const ds = dz * hx - dx * hz;
      const a0 = -v.info.length - 0.3;
      const a1 = 0.3 + Math.min(10, v.v * 1.5);
      const hw = v.def.hw + 0.35;
      let t0 = 0;
      let t1 = 1;
      if (da > 1e-9 || da < -1e-9) {
        let ta = (a0 - pa) / da;
        let tb = (a1 - pa) / da;
        if (ta > tb) {
          const q = ta;
          ta = tb;
          tb = q;
        }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
      } else if (pa < a0 || pa > a1) continue;
      if (t0 > t1) continue;
      if (ds > 1e-9 || ds < -1e-9) {
        let ta = (-hw - ps) / ds;
        let tb = (hw - ps) / ds;
        if (ta > tb) {
          const q = ta;
          ta = tb;
          tb = q;
        }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
      } else if (ps < -hw || ps > hw) continue;
      if (t0 <= t1) return true;
    }
    return false;
  }

  /** The walkers on a carriageway within reach of the vehicles (once a step). */
  _gatherWalkers() {
    const w = this.walkers;
    let n = 0;
    if (w && w.key1 && w.key2) {
      const r2 = (this.radius + 60) * (this.radius + 60);
      const k1 = w.key1;
      const k2 = w.key2;
      const moving = !!(w.hx && w.hz && w.v);
      const road = this._onRoad || (this._onRoad = new OnRoad(this.nav.streets, this.nav.tram));
      road.scan(w, this.cx, this.cz, 170 * 170);
      for (let i = 0, cap = Math.min(w.cap, k1.length); i < cap && n < WALKERS; i++) {
        if ((k1[i] < 0 && k2[i] < 0 && !road.on(i)) || w.mode[i] === 0) continue;
        const dx = w.x[i] - this.cx;
        const dz = w.z[i] - this.cz;
        if (dx * dx + dz * dz > r2) continue;
        this._wx[n] = w.x[i];
        this._wz[n] = w.z[i];
        const sp = moving ? w.v[i] : 0;
        this._wvx[n] = moving ? w.hx[i] * sp : 0;
        this._wvz[n] = moving ? w.hz[i] * sp : 0;
        n++;
      }
    }
    this._wn = n;
  }

  /** Where the player is, and whether on foot (vehicles stop for them). */
  setPlayer(x, y, z, onFoot) {
    this.px = x;
    this.py = y;
    this.pz = z;
    this.onFoot = onFoot;
  }

  /** Local time (hours), frequency factor, largest number of vehicles. */
  setClock(hours, frequency = 1, capacity = 40) {
    if (Math.abs(wrapHours(hours - this.hours)) > 0.25) {
      this.clock0 = hours * 3600 - this.time;
      this._done.clear();
    }
    this.hours = hours;
    this.frequency = frequency;
    this.capacity = capacity;
  }

  /** After a teleport: fill the new area at once. */
  refill() {
    this._fill = true;
  }

  /** Remove every vehicle. */
  clear() {
    for (const v of [...this.vehicles]) this._remove(v);
    this.vehicles.length = 0;
    this._done.clear();
  }

  /* ------------------------------------------------------------------------------------------ spawn */

  /** Seconds of the timetable day. */
  get clock() {
    return this.clock0 + this.time;
  }

  _spawnPass() {
    const tr = this.transit;
    if (!tr) return;
    const t = this.clock;
    const R = this.radius;
    const cand = this._cand;
    cand.length = 0;
    const now = this.time;
    for (const [k, until] of this._done) if (until < now) this._done.delete(k);
    for (let ri = 0; ri < tr.routes.length; ri++) {
      const r = tr.routes[ri];
      const poly = this._poly[ri];
      if (poly.maxX < this.cx - R || poly.minX > this.cx + R || poly.maxZ < this.cz - R || poly.minZ > this.cz + R) continue;
      const H = headwayAt(r, this.hours, this.crowd[ri], this.frequency);
      if (!Number.isFinite(H)) continue;
      const phase = phaseOf(r, H);
      const speed = AVG_SPEED[r.type] || AVG_SPEED.bus;
      // intervals of the route inside the area
      const p = poly.pts;
      let a = -1;
      for (let i = 0; i <= p.length; i += 3) {
        const inside = i < p.length && (p[i + 1] - this.cx) ** 2 + (p[i + 2] - this.cz) ** 2 <= R * R;
        if (inside && a < 0) a = p[i];
        if (!inside && a >= 0) {
          const b = i < p.length ? p[i] : poly.length;
          departuresIn(t, H, phase, speed, poly.length, a, b, (n, u) => {
            const key = ri * 1048576 + (((n % 1048576) + 1048576) % 1048576);
            if (this._live.has(key) || this._done.has(key)) return;
            cand.push({ ri, n, u, key, H, d: 0 });
          });
          a = -1;
        }
      }
    }
    this.stats.candidates = cand.length;
    if (!cand.length) return;
    // nearest first
    for (const c of cand) {
      const r = tr.routes[c.ri];
      const { run, s } = this._runOf(r, c.u);
      tr.sample(r, run, s, 0, _S, 0);
      c.d = Math.hypot(_S.x - this.cx, _S.z - this.cz);
      c.x = _S.x;
      c.z = _S.z;
      c.run = run;
      c.s = s;
    }
    cand.sort((p, q) => p.d - q.d);
    let made = 0;
    for (const c of cand) {
      if (this.vehicles.length >= this.capacity) break;
      if (made >= (this._fill ? 40 : 3)) break;
      if (!this._fill && this.isVisible(c.x, 2, c.z, 20)) continue;
      if (this._spawn(c)) made++;
    }
    this._fill = false;
  }

  /** Run and metres along it of a distance along the whole route. */
  _runOf(r, u) {
    let run = 0;
    while (run < r.runs.length - 1 && u > r.runs[run].length) {
      u -= r.runs[run].length;
      run++;
    }
    return { run, s: Math.max(0, Math.min(r.runs[run].length, u)) };
  }

  _spawn(c) {
    const tr = this.transit;
    const r = tr.routes[c.ri];
    const g = tr.graphs[r.graph];
    const run = r.runs[c.run];
    tr.locate(r, c.run, c.s, _pos);
    if (_pos.de < 0) return false;
    const de = _pos.de;
    const tram = r.graph === 'tram';
    const occ = tram ? this.occTram : this.occStreets;
    if (!occ || (!tram && !g.drivable(de))) return false;
    // not on a raised bridge, nor past its barrier (a schedule position there is a vehicle held at the line)
    const dr = this.draw;
    if (dr && dr.any) {
      const T = tram ? dr.tram : dr.streets;
      if (T) {
        const gb = T.gateB[de];
        if (gb >= 0 && dr.closed[gb] && _pos.s > T.gateS[de] - 20) return false;
        const sb = T.spanB[de];
        if (gb < 0 && sb >= 0 && dr.closed[sb]) return false;
      }
    }
    // half a headway from any vehicle of the same route
    const speed = AVG_SPEED[r.type] || AVG_SPEED.bus;
    const minGap = Math.min(600, Math.max(60, 0.5 * c.H * speed));
    for (const o of this.vehicles) {
      if (o.ri === c.ri && o.run === c.run && Math.abs(o.runS - c.s) < minGap) {
        this._done.set(c.key, this.time + 120);
        return false;
      }
    }
    const busy = this._busy(g, de);
    const seed = hash32(this.seed ^ hashString(`${r.id}:${c.n}`));
    const mi = pickModel(r.type, r.ref, (seed % 100000) / 100000, { busy });
    const v = new ServiceVehicle(mi, seed);
    v.idx = _pos.index;
    v.cur = new LaneCursor(g);
    v.cur.place(de, tram ? 0 : this._kerbLane(g, de), _pos.s);
    // (in the lane its next turn is made from, unless it is about to stop at the kerb)
    let lane = v.cur.lane;
    if (!tram && lane > 0) {
      const want = this._wantLane(v, run);
      if (want < lane && !this._stopWithin(r, c.run, c.s, 60)) lane = want;
    }
    let s = Math.max(g.laneStart(de) + 0.5, Math.min(g.laneEnd(de) - 0.5, _pos.s));
    const L = v.info.length;
    // room: nothing in the register from a vehicle length behind to 8 m ahead of the front
    const front = s + v.def.frontRef;
    if (occ.leader(de, tram ? -1 : lane, front - L - 4, -1, _lead) && _lead.gap < L + 14) {
      this.stats.blockedSpawns++;
      return false;
    }
    v.route = r;
    v.ri = c.ri;
    v.run = c.run;
    v.key = c.key;
    v.n = c.n;
    v.busy = busy;
    v.cur.place(de, lane, s);
    v.cur.offset = !tram && g.deLanes[de] === 0 ? -g.deLaneW[de] : 0;
    const cur = v.cur;
    cur.ahead = (cc) => this._chooseNext(v, cc);
    v.occ = occ;
    const kind = r.type === 'tram' ? MOVER.TRAM : r.type === 'trolleybus' ? MOVER.TROLLEYBUS : MOVER.BUS;
    v.id = occ.add(kind, L, 2.55);
    if (tram && this.occStreets) v.sid = this.occStreets.add(MOVER.TRAM, L, 2.55);
    v.setRouteLamps(r.ref);
    v.dest = destinationOf(r);
    // a straight-free trail: sample the run backwards on the lane line
    this._layTrail(v, c.s);
    v.runS = c.s;
    v.runS0 = c.s;
    this._nextStop(v);
    // service begins with the initial speed of the traffic around
    v.v = tram ? 5 : 6;
    v.load = this._loadNow(v);
    cur.sample(_S);
    v.headingX = _S.hx;
    v.headingZ = _S.hz;
    v.place();
    this._report(v);
    this.vehicles.push(v);
    this._live.set(c.key, v);
    this.stats.spawned++;
    if (this.onSpawn) this.onSpawn(v);
    return true;
  }

  /** People aboard now (0..1): the hour of the day, the corridor, a little randomness. */
  _loadNow(v) {
    const f = serviceAt(this.hours);
    const k = (hash32(v.key ^ 0x9e37) % 1000) / 1000;
    return Math.max(0.05, Math.min(1, f * (v.busy ? 0.75 : 0.55) + (k - 0.5) * 0.35));
  }

  /** Is this a street where the dwell is longer (the show street of the city: Nevsky)? Cached per edge name. */
  _busy(g, de) {
    const name = g.nameOf(de >> 1) || '';
    let b = this._busyName.get(name);
    if (b === undefined) {
      b = theCity().streets.isMain(name);
      this._busyName.set(name, b);
    }
    return b;
  }

  _kerbLane(g, de) {
    return Math.max(0, g.deLanes[de] - 1);
  }

  /**
   * The lane a bus should be in: the kerb lane, or the one its next turn is made from. Looks over the next pieces
   * of its way: on a street cut into pieces of forty metres the two lanes to the inside do not fit into the last.
   */
  _wantLane(v, run) {
    const g = v.cur.graph;
    const des = run.des;
    let k = v.idx;
    let d = v.cur.toEnd();
    let want = -1;
    for (; k + 1 < des.length && k < v.idx + 6 && d < LANE_AHEAD; k++) {
      const mask = g.lanesToward(des[k], des[k + 1]);
      const n = g.deLanes[des[k]];
      if (mask !== (1 << n) - 1) {
        for (want = n - 1; want > 0 && !(mask & (1 << want)); want--);
        break;
      }
      d += g.edgeLen[des[k + 1] >> 1];
    }
    if (want < 0) return this._kerbLane(g, des[v.idx]);
    // back along the way: the lanes that lead there
    for (k--; k >= v.idx; k--) {
      let best = 0;
      let off = 99;
      for (let l = g.deLanes[des[k]] - 1; l >= 0; l--) {
        const o = Math.abs(g.laneInto(des[k], l, des[k + 1]) - want);
        if (o < off) {
          off = o;
          best = l;
        }
      }
      want = best;
    }
    return want;
  }

  _layTrail(v, s0) {
    const tr = this.transit;
    const r = v.route;
    const g = v.cur.graph;
    const tram = r.graph === 'tram';
    const back = v.info.length + 10;
    const step = 0.4;
    const fromKerb = tram ? 0 : this._kerbLane(g, v.cur.de) - v.cur.lane;
    v.trail.head = -1;
    v.trail.n = 0;
    for (let b = back; b >= 0; b -= step) {
      const s = Math.max(0, s0 - b);
      tr.locate(r, v.run, s, _pos);
      if (_pos.de < 0) continue;
      const lane = tram ? 0 : Math.max(0, this._kerbLane(g, _pos.de) - fromKerb);
      const off = g.laneOffset(_pos.de, lane) + (!tram && g.deLanes[_pos.de] === 0 ? -g.deLaneW[_pos.de] : 0);
      g.sample(_pos.de, _pos.s, off, _P, 1);
      if (v.def.mode === 'trolleybus') v.trail.push(_P.x, _P.y, _P.z, _P.x, _P.z);
      else v.trail.push(_P.x, _P.y, _P.z);
    }
    // the exact front
    v.cur.sample(_S);
    if (v.def.mode === 'trolleybus') v.trail.push(_S.x, _S.y, _S.z, _S.x, _S.z);
    else v.trail.push(_S.x, _S.y, _S.z);
    v.wireY = _S.y + WIRE.height;
  }

  /** The cursor reached the end of its lane with nothing chosen: the next edge of the run. */
  _chooseNext(v, cur) {
    const run = v.route.runs[v.run];
    const k = v.idx + 1;
    if (k < run.des.length) cur.setNext(run.des[k]);
  }

  /** Is there a stop of route `r` within `far` metres after `s` on its run? */
  _stopWithin(r, run, s, far) {
    const tr = this.transit;
    const cum = r.runs[run].cum;
    for (let k = r.stop0, end = r.stop0 + r.stopCount; k < end; k++) {
      if (tr.stopRun[k] !== run) continue;
      const d = cum[tr.stopIndex[k]] + tr.stopD[k] - s;
      if (d > -2 && d < far) return true;
    }
    return false;
  }

  /** The next stop of the run ahead of the vehicle and where it stands there. */
  _nextStop(v) {
    const tr = this.transit;
    const r = v.route;
    v.stopK = -1;
    for (let k = r.stop0, end = r.stop0 + r.stopCount; k < end; k++) {
      if (tr.stopRun[k] !== v.run || k === v.servedK) continue;
      const at = this._stopAt(v, k);
      if (at >= v.runS - 0.5) {
        v.stopK = k;
        v.stopAt = at;
        const dx = tr.stopPX[k] - tr.stopX[k];
        const dz = tr.stopPZ[k] - tr.stopZ[k];
        // no platform: the waiting place is beyond the kerb lane, people cross the roadway to the tram
        v.platform = Math.hypot(dx, dz) < 4.5;
        return;
      }
    }
  }

  /** Metres along the run of the front axle at stop k: past the stop point, never inside a junction. */
  _stopAt(v, k) {
    const tr = this.transit;
    const r = v.route;
    const run = r.runs[tr.stopRun[k]];
    const i = tr.stopIndex[k];
    const de = run.des[i];
    const g = v.cur.graph;
    let d = tr.stopD[k] + STOP_AHEAD;
    const lo = g.laneStart(de) + v.info.length - v.def.frontRef + 1;
    const hi = g.laneEnd(de) - 1.5;
    if (hi > lo) d = Math.max(lo, Math.min(hi, d));
    else d = Math.min(Math.max(d, g.laneStart(de)), Math.max(g.laneStart(de), hi));
    return run.cum[i] + d;
  }

  /* ------------------------------------------------------------------------------------------- step */

  /** @param {number} dt seconds */
  step(dt) {
    if (!this.transit) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    if (this.time >= this._spawnAt) {
      this._spawnAt = this.time + SPAWN_EVERY;
      this._spawnPass();
    }
    const list = this.vehicles;
    this._gatherWalkers();
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      v.events = 0;
      this._drive(v, dt);
    }
    // removals
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i];
      if (v === this.ridden) continue;
      const d = Math.hypot(v.cx - this.cx, v.cz - this.cz);
      const gone = v.state === STATE.END || v.done || d > this.radius + KEEP || (v.stall > 120 && v.state === STATE.DRIVE);
      const over = v.state === STATE.END && v.halted > END_WAIT && d > END_FAR;
      if (over || (gone && !this.isVisible(v.cx, v.cy, v.cz, v.radius))) {
        this._remove(v);
        list.splice(i, 1);
      }
    }
  }

  _remove(v) {
    if (v.occ && v.id >= 0) v.occ.remove(v.id);
    if (v.sid >= 0 && this.occStreets) this.occStreets.remove(v.sid);
    v.id = -1;
    v.sid = -1;
    this._live.delete(v.key);
    this._done.set(v.key, this.time + 1800);
    this.stats.removed++;
    if (this.onRemove) this.onRemove(v);
  }

  /**
   * A run with the way on after its last stop: through the loop (or round the block) to where the line begins in the
   * other direction, and along it. A vehicle never ends its service on the rails in front of the player. The same
   * route object with one longer run; made once per run. Null where the network ends (the rim of the map).
   */
  _onward(r, runIndex) {
    const key = `${r.index}:${runIndex}`;
    let out = this._onwardOf.get(key);
    if (out !== undefined) return out;
    out = null;
    const tr = this.transit;
    const run = r.runs[runIndex];
    const g = tr.graphOf(r);
    const last = run.des[run.des.length - 1];
    if (!g.isBorder(g.endNode(last))) {
      const add = [];
      let len = 0;
      const push = (de) => {
        add.push(de);
        len += g.length(de);
      };
      const router = r.graph === 'tram' ? this.nav.tramRouter : this.nav.router;
      const end = g.endNode(last);
      let back = null;
      let best = LOOP_REACH;
      for (const q of tr.routes) {
        if (q === r || q.type !== r.type || q.ref !== r.ref || !q.runs.length) continue;
        const a = g.startNode(q.runs[0].des[0]);
        const d = Math.hypot(g.nodeX[a] - g.nodeX[end], g.nodeZ[a] - g.nodeZ[end]);
        if (d < best) {
          best = d;
          back = q.runs[0];
        }
      }
      if (router && back) {
        const path = createPath();
        let ok = router.route(last, back.des[0], path, { psv: true, uturn: false, maxExpand: 40000 }) && path.length < 3 * LOOP_REACH;
        // (a crossover, where a tram with two cabs would change ends: ours have one)
        for (let k = 0; ok && k + 1 < path.count; k++) if (Math.abs(g.turn(path.des[k], path.des[k + 1])) > SHARP) ok = false;
        if (ok) {
          for (let k = 1; k < path.count; k++) push(path.des[k]);
          for (let k = path.count > 1 ? 1 : 0; k < back.des.length && len < ONWARD; k++) push(back.des[k]);
        }
      }
      // no way back found: on along the street or the track
      if (router && !add.length) {
        const rnd = mulberry32(hashString(key));
        for (let de = last; len < ONWARD; ) {
          let next = -1;
          for (let k = 0; k < 6 && (next < 0 || next === (de ^ 1) || Math.abs(g.turn(de, next)) > SHARP); k++) next = router.nextRandom(de, rnd(), { psv: true });
          if (next < 0 || next === (de ^ 1) || add.includes(next) || Math.abs(g.turn(de, next)) > SHARP) break;
          push(next);
          de = next;
        }
      }
      if (add.length) {
        const des = new Int32Array(run.des.length + add.length);
        des.set(run.des);
        des.set(add, run.des.length);
        const cum = new Float32Array(des.length + 1);
        cum.set(run.cum);
        for (let k = run.des.length; k < des.length; k++) cum[k + 1] = cum[k] + g.length(des[k]);
        const runs = r.runs.slice();
        runs[runIndex] = { ...run, des, cum, length: cum[des.length] };
        out = { ...r, runs };
      }
    }
    this._onwardOf.set(key, out);
    return out;
  }

  /** Distance along the run of the cursor. */
  _runPos(v) {
    const run = v.route.runs[v.run];
    const c = v.cur;
    const g = c.graph;
    if (!c.onConn) return run.cum[v.idx] + c.s;
    const a = run.cum[v.idx] + g.laneEnd(c.de);
    const b = v.idx + 1 < run.des.length ? run.cum[v.idx + 1] + g.laneStart(c.next) : a;
    return a + (b - a) * Math.min(1, c.d / Math.max(0.1, c.conn.length));
  }

  _drive(v, dt) {
    const m = MOTION[v.def.mode];
    const cur = v.cur;
    const g = cur.graph;
    const tram = v.def.mode === 'tram';
    let run = v.route.runs[v.run];
    v.age += dt;
    v.halted = v.v < 0.05 && v.state !== STATE.DWELL ? v.halted + dt : 0;
    v.runS = this._runPos(v);
    // the end of the line comes up: the way on through the loop
    if (!v.done && v.stopK < 0 && run.length - v.runS < 100) {
      v.done = true;
      const on = this._onward(v.route, v.run);
      if (on) {
        v.route = on;
        run = on.runs[v.run];
      }
    }

    // ---- choose the next edge early (the register and the junction rules want to know it)
    if (!cur.onConn && cur.next < 0 && cur.toEnd() < 60) this._chooseNext(v, cur);

    // ---- lanes (buses): the inside lane before a left turn, the kerb lane otherwise
    let laneHold = Infinity;
    v.asks = 0;
    if (!tram && !cur.onConn && g.deLanes[cur.de] > 1 && cur.shift === 0) {
      let want = this._wantLane(v, run);
      // not right before the stop: stay at the kerb
      const toStop = v.stopK >= 0 ? v.stopAt - v.runS : Infinity;
      // round a van that stands there with its hazard lights on, or a sweeper (traffic/roles.js)
      if (want > 0 && toStop > 40) {
        const occ = this.occStreets;
        if (occ.leader(cur.de, want, cur.s + v.def.frontRef, v.id, _lead2) && _lead2.gap < 50 && occ.halt[_lead2.id] === 2) want--;
      }
      if (want === cur.lane) v.held = 0;
      if (want !== cur.lane && !(toStop < 40 && want < cur.lane)) {
        // one lane at a time, and only into a free gap (a slow one needs less of it)
        const to = cur.lane + (want > cur.lane ? 1 : -1);
        const left = cur.toEnd();
        const behind = v.v < 3 ? 3.5 : 6;
        const free = !this.occStreets.leader(cur.de, to, cur.s + v.def.frontRef - v.info.length - behind, v.id, _lead2) || _lead2.gap > v.info.length + behind + 2.5 + v.v * 0.7;
        if (left > 12 && free && !this._beside(v, to - cur.lane)) {
          cur.changeLane(to, Math.max(12, Math.min(30, left - 6)));
          v.held = 0;
        } else if (cur.next >= 0 && v.held < HELD_MAX && this._wrongLane(v, run)) {
          // the turn is not made from this lane: it waits for a gap with room left to pull over, and the cars that
          // come up beside it let it in
          const need = 13 * Math.abs(want - cur.lane) + 1;
          if (left > need - 3) laneHold = left - need;
          if (left > 12 && v.v < 5 && v.held < ASK_FOR) v.asks = to - cur.lane;
          if (v.v < 0.3) v.held += dt;
        }
      }
    }

    // ---- dwell at a stop
    if (v.state === STATE.DWELL) {
      v.stood += dt;
      v.v = 0;
      const open = v.stood > 1.5 && v.stood < v.dwell - 2.5;
      const target = open ? 1 : 0;
      const before = v.door;
      v.door = Math.max(0, Math.min(1, v.door + (target > v.door ? dt / 1.8 : target < v.door ? -dt / 1.6 : 0)));
      if (before === 0 && v.door > 0) v.events |= 1;
      if (before === 1 && v.door < 1) v.events |= 2;
      if (v === this.ridden && v.stood > v.dwell - 3 && this.holdDoors) v.dwell = v.stood + 3;
      if (v.stood >= v.dwell && v.door === 0) {
        v.state = STATE.DRIVE;
        v.servedK = v.stopK;
        if (v.served.length >= 64) v.served.shift();
        v.served.push(v.stopK);
        this.stats.stopsServed++;
        v.events |= 32;
        this._nextStop(v);
      }
      this._report(v);
      return;
    }

    // ---- the speed this frame
    let vmax = Math.min(m.cruise, tram ? m.cruise : Math.max(6, g.speed(cur.de)));
    if (tram && cur.onConn) vmax = Math.min(vmax, 4.2);
    let vA = vmax;
    let why = WHY.NONE;
    const b = m.brake;
    const lim = (vt, dist, w) => {
      const x = Math.sqrt(vt * vt + 2 * b * Math.max(0, dist));
      if (x < vA) {
        vA = x;
        why = w;
      }
    };
    // curves: heading change over the next metres (refreshed four times a second)
    if (v.age >= v.curveAt) {
      v.curveAt = v.age + 0.25;
      this._curve(v, m);
    }
    if (v.vCurve < vA) {
      vA = v.vCurve;
      why = WHY.CURVE;
    }
    lim(v.vCurve2, 10, WHY.CURVE);
    // the stop
    if (v.stopK >= 0) {
      const d = v.stopAt - v.runS;
      if (d < -2) this._nextStop(v);
      else {
        lim(0, d, WHY.STOP);
        // pull in to the kerb over the last metres (trolleybuses stay under the wires)
        v.pullTarget = d < 30 && !tram ? (v.def.mode === 'trolleybus' ? 0.45 : 0.8) : 0;
        if (d < 0.6 && v.v < 0.25) {
          v.state = STATE.DWELL;
          v.stood = 0;
          v.v = 0;
          const lo = v.busy ? m.dwellBusy[0] : m.dwell[0];
          const hi = v.busy ? m.dwellBusy[1] : m.dwell[1];
          const u = (hash32(v.key * 31 + v.stopK) % 1000) / 1000;
          v.dwell = lo + (hi - lo) * u;
          v.events |= 16 | 8;
          v.load = Math.max(0.05, Math.min(1, this._loadNow(v) + (u - 0.5) * 0.2));
          this._report(v);
          return;
        }
      }
    } else v.pullTarget = 0;
    // end of the run
    if (!cur.onConn && v.idx >= run.des.length - 1) {
      const d = cur.toEnd();
      lim(0, d - 0.5, WHY.END);
      if (d < 1 && v.v < 0.3) v.state = STATE.END;
    }
    // lights, junction, pedestrians
    if (!tram) {
      this._junction(v, lim);
      this._lightsAhead(v, lim);
    } else this._tramRules(v, lim);
    if (laneHold < Infinity) lim(0, laneHold, WHY.LEADER);
    // the vehicle ahead
    if (cur.leader(v.occ, v.id, 120, _lead)) {
      // (room to pull out where the one ahead stands for a while)
      const out = !tram && !cur.onConn && v.occ.halt[_lead.id] === 2 && g.deLanes[cur.de] > 1 ? 9 : 0;
      const gap = _lead.gap - 2.5 - out - 0.9 * v.v;
      lim(_lead.speed, gap, WHY.LEADER);
      if (_lead.gap < 1.5) {
        vA = 0;
        why = WHY.LEADER;
      }
    } else if (!cur.onConn && v.idx + 2 < run.des.length) {
      // and one edge further when the next one is short (a link inside a junction drawn as several nodes): a
      // queue standing in the junction reaches back over it
      const de2 = run.des[v.idx + 2];
      const d0 = run.cum[v.idx + 2] + g.laneStart(de2) - v.runS - v.def.frontRef;
      if (d0 < 60 && v.occ.leader(de2, tram ? -1 : this._kerbLane(g, de2), g.laneStart(de2) - 0.01, v.id, _lead)) {
        lim(_lead.speed, d0 + _lead.gap - 2.5 - 0.9 * v.v, WHY.LEADER);
      }
    }
    if (tram && v.streetDe >= 0 && this.occStreets.leader(v.streetDe, v.streetLane, v.streetS, v.sid, _lead2)) {
      lim(_lead2.speed, _lead2.gap - 3 - 0.9 * v.v, WHY.LEADER);
    }
    // a car that stands in the way: across the rails, or with its tail in the junction
    if (this.traffic !== null && v.stall < CAR_GIVE_UP) {
      const gap = this._carGap(v);
      if (gap < Infinity) lim(this._carV, gap - 1.5 - (this._carV > 0 ? 0.6 * v.v : 0), WHY.LEADER);
      v.carBy = gap < 4 ? this._carId : -1;
    } else v.carBy = -1;
    // the barrier of a raised bridge on this edge of the run or on the next two
    const dr = this.draw;
    if (dr !== null && dr.any) {
      const T = tram ? dr.tram : dr.streets;
      for (let i = v.idx; T && i < v.idx + 3 && i < run.des.length; i++) {
        const de = run.des[i];
        const bi = T.gateB[de];
        if (bi < 0 || !dr.closed[bi]) continue;
        const d = run.cum[i] + T.gateS[de] - v.runS - v.def.frontRef;
        if (d < -1.5 || v.gatePass === de) continue;
        // (it comes down in front of the bumper: too close to stop, on over the bridge)
        if (dr.since[bi] < 0.25 && d < (v.v * v.v) / (2 * b)) {
          v.gatePass = de;
          continue;
        }
        lim(0, d, WHY.BRIDGE);
        break;
      }
    }
    // somebody of the crowd on the carriageway in the way, or walking into it
    if (this._wn > 0) {
      const fx = v.trail.x[v.trail.head] + v.headingX * v.def.frontRef;
      const fz = v.trail.z[v.trail.head] + v.headingZ * v.def.frontRef;
      const far = Math.max(8, (v.v * v.v) / 5 + v.v * 0.6 + 4);
      const half = v.def.hw + 0.5;
      const X = this._wx;
      const Z = this._wz;
      let best = Infinity;
      for (let i = 0; i < this._wn; i++) {
        const dx = X[i] - fx;
        const dz = Z[i] - fz;
        const along = dx * v.headingX + dz * v.headingZ;
        if (along < -0.5 || along > far || along >= best) continue;
        const lat = dz * v.headingX - dx * v.headingZ;
        if (lat > half || lat < -half) {
          const t = Math.min(4, (along + 3) / (v.v > 1 ? v.v : 1));
          const lat2 = lat + (this._wvz[i] * v.headingX - this._wvx[i] * v.headingZ) * t;
          if ((lat2 > half && lat > 0) || (lat2 < -half && lat < 0)) continue;
        }
        best = along;
      }
      if (best < Infinity) {
        lim(0, best - 2, WHY.PEDS);
        if (tram && best < 20 && v.v > 1 && v.age > v.bellAt) {
          v.bellAt = v.age + 4;
          v.events |= 4;
        }
      }
    }
    // the player on foot in the way
    if (this.onFoot && v !== this.ridden) {
      const fx = v.trail.x[v.trail.head] + v.headingX * v.def.frontRef;
      const fz = v.trail.z[v.trail.head] + v.headingZ * v.def.frontRef;
      const dx = this.px - fx;
      const dz = this.pz - fz;
      const along = dx * v.headingX + dz * v.headingZ;
      const lat = Math.abs(dx * v.headingZ - dz * v.headingX);
      if (along > -0.5 && along < 35 && lat < v.def.hw + 0.7 && Math.abs(this.py - v.cy + 1.6) < 3) {
        lim(0, along - 2.5, WHY.PLAYER);
        if (tram && along < 28 && v.age > v.bellAt) {
          v.bellAt = v.age + 4;
          v.events |= 4;
        }
      }
    }

    // ---- integrate
    const aUp = m.accel * Math.max(0.15, 1 - (v.v / Math.max(0.1, vmax)) ** 4);
    let nv = vA >= v.v ? Math.min(vA, v.v + aUp * dt) : Math.max(vA, v.v - 3.5 * dt);
    if (nv < 0.01) nv = 0;
    if (v.v > 2 && nv < v.v - 2.0 * dt) v.events |= 8 * (v.v > 4 && nv < 0.5 ? 1 : 0);
    v.v = nv;
    v.why = why;
    if (nv < 0.05 && why !== WHY.LIGHT && why !== WHY.STOP && why !== WHY.BRIDGE) v.stall += dt;
    else v.stall = 0;
    // kerb pull-in
    const dp = v.pullTarget - v.pull;
    v.pull += Math.sign(dp) * Math.min(Math.abs(dp), dt * 0.35 * Math.max(0.3, v.v / 4));
    if (!tram) cur.offset = v.pull + (g.deLanes[cur.de] === 0 && !cur.onConn ? -g.deLaneW[cur.de] : 0);

    const ds = nv * dt;
    if (ds > 0) {
      const ev = cur.advance(ds);
      if (ev === EV_JOINED || (ev !== EV_HELD && !cur.onConn && cur.de !== run.des[v.idx])) {
        // find the new edge in the run (normally the next one)
        for (let k = v.idx; k < Math.min(run.des.length, v.idx + 4); k++) {
          if (run.des[k] === cur.de) {
            v.idx = k;
            break;
          }
        }
        v.commitDe = -1;
      }
      v.spin -= ds / (tram ? 0.33 : v.def.rw || 0.48);
      if (v.spin < -1000) v.spin += Math.PI * 200;
    }
    // ---- trail and pose
    cur.sample(_S);
    let wx = NaN;
    let wz = NaN;
    if (v.def.mode === 'trolleybus') {
      if (!cur.onConn) {
        g.sample(cur.de, cur.s, g.laneOffset(cur.de, this._kerbLane(g, cur.de)), _W, 0);
        wx = _W.x;
        wz = _W.z;
      } else {
        wx = _S.x;
        wz = _S.z;
      }
      v.wireY = _S.y + WIRE.height;
    } else if (tram) v.wireY = _S.y + WIRE.height;
    v.trail.push(_S.x, _S.y, _S.z, wx, wz);
    v.headingX = _S.hx;
    v.headingZ = _S.hz;
    v.place();
    this._report(v);
  }

  /** Curve speeds: now and over the next 10 m (lateral acceleration of the mode). */
  _curve(v, m) {
    const tr = this.transit;
    const r = v.route;
    const runLen = r.runs[v.run].length;
    const h0 = Math.atan2(v.headingX, -v.headingZ);
    tr.sample(r, v.run, Math.min(runLen, v.runS + 10), 0, _P, 0);
    const h1 = Math.atan2(_P.hx, -_P.hz);
    tr.sample(r, v.run, Math.min(runLen, v.runS + 24), 0, _P, 0);
    const h2 = Math.atan2(_P.hx, -_P.hz);
    const k1 = Math.abs(wrapAngle(h1 - h0)) / 10;
    const k2 = Math.abs(wrapAngle(h2 - h1)) / 14;
    v.vCurve = k1 > 1e-3 ? Math.max(2.2, Math.sqrt(m.lat / k1)) : 99;
    v.vCurve2 = k2 > 1e-3 ? Math.max(2.2, Math.sqrt(m.lat / k2)) : 99;
  }

  /** Lights, junction priority and pedestrians for a bus or trolleybus at the end of its edge. */
  _junction(v, lim) {
    const cur = v.cur;
    const g = cur.graph;
    if (cur.onConn) return;
    const de = cur.de;
    const nx = cur.next;
    const dStop = cur.toStop() - v.def.frontRef - 0.5;
    if (dStop > 70) return;
    if (dStop < -0.3 && v.commitDe !== de) v.commitDe = de;
    if (v.commitDe === de) return;
    const sig = this.signals;
    const st = sig ? sig.vehicle(de) : LIGHT.NONE;
    let stop = false;
    let why = WHY.LIGHT;
    if (st === LIGHT.RED || st === LIGHT.RED_AMBER) stop = true;
    else if (st === LIGHT.AMBER && (v.v * v.v) / (2 * 1.6) < dStop) stop = true;
    if (!stop && nx >= 0 && this.occStreets) {
      if (this.occStreets.pedsCrossing(de, nx) > 0) {
        stop = true;
        why = WHY.PEDS;
      } else if (g.degree(g.endNode(de)) >= 3 && dStop < 30) {
        const eta = Math.max(0, cur.toEnd()) / Math.max(v.v, 2);
        if (this.occStreets.junctionBlocked(v.id, de, nx, eta, _block)) {
          // patience: after half a minute it goes anyway (the register untangles the rest)
          if (v.stall < 30) {
            stop = true;
            why = WHY.JUNCTION;
          }
        }
      }
    }
    if (stop) lim(0, dStop, why);
    else if (dStop < Math.max(1.5, v.v * 0.3)) v.commitDe = de;
  }

  /**
   * Red lights further along the run than the edge the bus is on. A quarter of the lights of the city stand at
   * the end of a piece a few metres long: a driver who looked only at his own edge would be over the line before
   * he saw it. The front stops at that line; where the vehicle would then stand across a crossing or a junction,
   * it stops at the line before.
   */
  _lightsAhead(v, lim) {
    const sig = this.signals;
    if (!sig) return;
    const g = v.cur.graph;
    const run = v.route.runs[v.run];
    const nose = v.runS + v.def.frontRef;
    const reach = (v.v * v.v) / (2 * 1.6) + 15;
    const k = v.idx; // (while the vehicle turns into the next edge, still the one it comes from)
    let back = v.cur.onConn ? -1 : run.cum[k] + g.stopS(run.des[k]) - nose - 0.5;
    for (let i = k + 1; i < run.des.length && i <= k + 4; i++) {
      const de = run.des[i];
      if (run.cum[i] - nose > reach) return;
      const line = run.cum[i] + g.stopS(de) - nose - 0.5;
      if (line > reach) return;
      if (sig.controls(de) && line > -0.3) {
        const st = sig.vehicle(de);
        if (st === LIGHT.RED || st === LIGHT.RED_AMBER || (st === LIGHT.AMBER && (v.v * v.v) / (2 * 1.6) < line)) {
          const over = line - v.info.length < run.cum[i] - nose && this.occStreets.boxNode(g.startNode(de));
          lim(0, over && back > -0.3 ? back : line, WHY.LIGHT);
          return;
        }
      }
      back = line;
    }
  }

  /**
   * Where the reference point of a vehicle (`def.frontRef` behind its nose) will be `d` metres on along its run:
   * the pieces after the next one too, which its cursor does not know yet.
   * @param {Object} v one of `vehicles` @param {number} d metres @param {import('../nav/graph.js').NavSample} out
   * @returns {boolean} false beyond the end of the run
   */
  wayAt(v, d, out) {
    if (v.cur.peek(d, out, this._conn)) return true;
    const run = v.route && v.route.runs[v.run];
    if (!run) return false;
    const g = v.cur.graph;
    const at = this._runPos(v) + d;
    for (let k = v.idx + 1; k < run.des.length && k < v.idx + 8; k++) {
      const de = run.des[k];
      const s = at - run.cum[k];
      if (s > g.edgeLen[de >> 1]) continue;
      if (s < 0) break;
      g.sample(de, s, g.laneOffset(de, v.def.mode === 'tram' ? 0 : this._kerbLane(g, de)), out, 1);
      return true;
    }
    return false;
  }

  /**
   * The first section of a vehicle when its front has gone `d` metres on: both its axles follow the lane, so its nose
   * swings out of a bend and its flank cuts the inside of it. `L` metres of it from the nose, a little slimmer than
   * it is (who stands beside it is not in it).
   * @param {Object} v one of `vehicles` @param {number} d @param {number} L metres of the body, from its nose
   * @param {{x: number, z: number, bx: number, bz: number, L: number, W: number}} b filled
   * @returns {boolean} false beyond the end of the run
   */
  bodyAt(v, d, L, b) {
    const s = v.info.sections[0];
    const fr = v.def.frontRef;
    let hx = -Math.sin(v.pose.yaw[0]);
    let hz = -Math.cos(v.pose.yaw[0]);
    let x = v.trail.x[v.trail.head];
    let z = v.trail.z[v.trail.head];
    if (d > 0) {
      let qx = 0;
      let qz = 0;
      if (d < s.chord) {
        v.trail.at(s.chord - d, _T);
        qx = _T[0];
        qz = _T[2];
      } else {
        if (!this.wayAt(v, d - s.chord, _S)) return false;
        qx = _S.x;
        qz = _S.z;
      }
      if (!this.wayAt(v, d, _S)) return false;
      x = _S.x;
      z = _S.z;
      const l = Math.hypot(x - qx, z - qz);
      hx = l > 0.5 ? (x - qx) / l : _S.hx;
      hz = l > 0.5 ? (z - qz) / l : _S.hz;
    }
    b.bx = hx;
    b.bz = hz;
    b.L = L;
    b.W = v.def.hw * 2 - 0.22;
    b.x = x + hx * (fr - L / 2);
    b.z = z + hz * (fr - L / 2);
    return true;
  }

  /** The body of a vehicle as it stands now, as `bodyAt` gives it. */
  _touch(v, L) {
    this.bodyAt(v, 0, L, this._now);
    return this._now;
  }

  /**
   * Does the lane a bus is in lead away from its route, at the end of this piece or after pieces too short to change
   * the lane on (Nevsky is cut into many by the yards and crossings)?
   */
  _wrongLane(v, run) {
    const g = v.cur.graph;
    const des = run.des;
    let lane = v.cur.lane;
    for (let k = v.idx; k + 1 < des.length && k < v.idx + 6; k++) {
      if (!(g.lanesToward(des[k], des[k + 1]) & (1 << lane))) return true;
      lane = g.laneInto(des[k], lane, des[k + 1]);
      if (g.laneEnd(des[k + 1]) - g.laneStart(des[k + 1]) > 19) return false;
    }
    return false;
  }

  /**
   * Is a car beside a bus, or coming up beside it, on the side it wants to change to (`to` -1 left, 1 right)? The
   * register knows the cars on the same edge only; the pieces of an avenue are often shorter than the bus.
   */
  _beside(v, to) {
    const cars = this.traffic !== null && this.traffic.cars;
    if (!cars || v.stall > CAR_GIVE_UP) return false;
    const hx = v.headingX;
    const hz = v.headingZ;
    const ax = v.trail.x[v.trail.head];
    const az = v.trail.z[v.trail.head];
    const front = v.def.frontRef + 3;
    const back = v.def.frontRef - v.info.length - 2;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const dx = c.x - ax;
      const dz = c.z - az;
      const side = (dz * hx - dx * hz) * to;
      if (side < 1 || side > 5.4 || Math.abs(c.y - v.cy) > 4) continue;
      const along = dx * hx + dz * hz;
      const near = back - c.L / 2 - 1.5 * Math.max(0, c.v * (c.bx * hx + c.bz * hz) - v.v);
      if (along < front + c.L / 2 && along > near) return true;
    }
    return false;
  }

  /**
   * Metres the front of a vehicle can go on along its own way (rails, or the lane of a bus through the junction)
   * before it touches the body of a car that stands in it, or will be there by the time it comes (it crosses the
   * way, or goes the same way ahead where the two merge); Infinity when the way is free. Sets `_carV`, the speed
   * of that car along the way, and `_carId`.
   */
  _carGap(v) {
    const cars = this.traffic.cars;
    if (!cars) return Infinity;
    const hx = v.headingX;
    const hz = v.headingZ;
    const ax = v.trail.x[v.trail.head];
    const az = v.trail.z[v.trail.head];
    const fr = v.def.frontRef;
    const L = v.info.sections[0].L;
    const far = Math.min(45, (v.v * v.v) / 2 + 20);
    const near = this._near;
    let n = 0;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const dx = c.x - ax;
      const dz = c.z - az;
      const r = far + L + c.L / 2;
      const along = dx * hx + dz * hz;
      if (dx * dx + dz * dz > r * r || along < -L || Math.abs(c.y - v.cy) > 4) continue;
      if (along < 0 && c.v > CAR_CREEPS) continue;
      // (one that goes the same way beside it, its nose behind, is no obstacle, nor is one that brakes to let it by; of
      // two that run side by side the one whose nose is ahead goes first, as the drivers of the cars have it)
      if (c.v > CAR_CREEPS && (c.bx * hx + c.bz * hz > 0.5 ? along + c.L / 2 < fr + 1 : c.geoBig === v)) continue;
      near[n++] = c;
    }
    if (n === 0) return Infinity;
    // its nose, metre by metre along the way, and the whole of its first section for those that stand beside it
    const b = this._nose;
    const body = this._body;
    const o = this._other;
    this._carV = 0;
    for (let d = 0; d <= far; d += 1) {
      if (!this.bodyAt(v, d, 2.4, b)) break;
      this.bodyAt(v, d, L, body);
      body.W -= SLIM;
      for (let k = 0; k < n; k++) {
        const c = near[k];
        if (!c) continue;
        // (a moving one is so much further by then)
        const go = c.v > (c.cur && c.cur.onConn ? CAR_TURNS : CAR_CREEPS) ? (c.v * d) / Math.max(v.v, 3) : 0;
        o.x = c.x + c.bx * go;
        o.z = c.z + c.bz * go;
        o.bx = c.bx;
        o.bz = c.bz;
        o.L = c.L;
        o.W = c.W;
        this._carId = c.id;
        if (!probeHits(b, 0, o)) {
          if (go > 0 || !probeHits(body, 0, o)) continue;
          if (d > 0) return d - 1;
          // (against its flank already: on, out of it; but not to sweep on over one that stands there)
          if (this.bodyAt(v, 2, L, body)) {
            const now = depthOf(this._touch(v, L), 0, o);
            const soon = depthOf(body, 0, o);
            if (soon > now + 0.15 || (this.bodyAt(v, 5, L, body) && depthOf(body, 0, o) > now + 0.2)) return 0;
          }
          near[k] = null;
          this.bodyAt(v, d, L, body);
          body.W -= SLIM;
          continue;
        }
        if (d > 0) {
          if (go > 0) this._carV = Math.max(0, c.v * (c.bx * b.bx + c.bz * b.bz));
          // (before its way out, when it turns across: else the two would stand nose to nose)
          return c.cur && c.cur.onConn && this.traffic.leavesWay ? Math.min(d - 1, this.traffic.leavesWay(c, v, d)) : d - 1;
        }
        // (its flank against ours already: past it; but not into one that stands before the nose)
        if ((o.x - b.x) * hx + (o.z - b.z) * hz > 1) return 0;
        near[k] = null;
      }
    }
    return Infinity;
  }

  /** A tram: the street lights where the track runs in the roadway, the junctions of the track. */
  _tramRules(v, lim) {
    const cur = v.cur;
    const g = cur.graph;
    // tram-tram junctions
    if (!cur.onConn && cur.next >= 0 && g.degree(g.endNode(cur.de)) >= 3) {
      const d = cur.toEnd() - v.def.frontRef - 0.5;
      if (d < 25 && d > -0.3 && v.commitDe !== cur.de) {
        const eta = Math.max(0, d) / Math.max(v.v, 2);
        if (this.occTram.junctionBlocked(v.id, cur.de, cur.next, eta, _block) && v.stall < 30) lim(0, d, WHY.JUNCTION);
        else if (d < 2) v.commitDe = cur.de;
      }
    }
    // the street light ahead of the front: at the end of this piece of the street, or of a short one after it
    const sig = this.signals;
    let sd = v.streetDe;
    let base = -v.streetS - 0.5;
    for (let k = 0; k < 3 && sd >= 0 && sig && base < 40; k++) {
      if (sig.controls(sd)) {
        const dStop = base + this.streets.stopS(sd);
        if (dStop > -0.3 && dStop < 70) {
          const st = sig.vehicle(sd);
          if (st === LIGHT.RED || st === LIGHT.RED_AMBER || (st === LIGHT.AMBER && (v.v * v.v) / (2 * 1.6) < dStop)) lim(0, dStop, WHY.LIGHT);
        }
        if (dStop > -0.3) break;
      }
      base += this.streets.edgeLen[sd >> 1];
      sd = this.occStreets.straight(sd);
    }
  }

  /** Keep the registers in step. */
  _report(v) {
    const cur = v.cur;
    const occ = v.occ;
    if (!occ || v.id < 0) return;
    const fr = v.def.frontRef;
    const lane2 = cur.fromLane >= 0 && Math.abs(cur.shift) > 0.4 ? cur.fromLane : -1;
    const tram = v.def.mode === 'tram';
    occ.update(v.id, cur.occDe, tram ? -1 : cur.occLane, cur.occS + fr, v.v, lane2);
    // at its stop: the cars behind may go round it, until it is about to pull out (then they let it go)
    if (!tram) occ.halt[v.id] = v.state === STATE.DWELL && v.stood < v.dwell - 5 ? 1 : 0;
    if (!cur.onConn) occ.setNext(v.id, cur.next);
    if (tram && this.occStreets && v.sid >= 0) {
      // the front of the tram on the street graph
      const t = v.trail;
      const fx = t.x[t.head] + v.headingX * fr;
      const fz = t.z[t.head] + v.headingZ * fr;
      const de = this.streets.locate(fx, fz, v.headingX, v.headingZ, 2.6, _hit);
      if (de < 0) {
        this.occStreets.leave(v.sid);
        v.streetDe = -1;
      } else {
        const all = v.state === STATE.DWELL && !v.platform;
        this.occStreets.update(v.sid, de, all ? -1 : _hit.lane, _hit.s, v.v);
        v.streetDe = de;
        v.streetS = _hit.s;
        v.streetLane = _hit.lane;
      }
    }
  }

  /* ---------------------------------------------------------------------------------------- queries */

  /** The vehicle standing with open doors nearest to (x, z) within `r` metres of a door, or null. */
  openDoorNear(x, z, r, out) {
    let best = null;
    let bestD = r;
    for (const v of this.vehicles) {
      if (v.state !== STATE.DWELL || v.door < 0.6) continue;
      if (Math.hypot(v.cx - x, v.cz - z) > v.radius + r) continue;
      const m = v.def;
      for (let i = 0; i < m.sections.length; i++) {
        const s = m.sections[i];
        for (let k = 0; k < (s.doors || []).length; k++) {
          const dz = (s.doors[k][0] + s.doors[k][1]) / 2 - s.L / 2;
          const yaw = v.pose.yaw[i];
          const c = Math.cos(yaw);
          const sn = Math.sin(yaw);
          // local (hw + 0.4, 0, dz) to world
          const lx = m.hw + 0.4;
          const wx = v.pose.sx[i] + c * lx + sn * dz;
          const wz = v.pose.sz[i] - sn * lx + c * dz;
          const d = Math.hypot(wx - x, wz - z);
          if (d < bestD) {
            bestD = d;
            best = v;
            if (out) {
              out.section = i;
              out.door = k;
              out.x = wx;
              out.z = wz;
              out.dz = dz;
            }
          }
        }
      }
    }
    return best;
  }

  /** Mean, largest and count of the lateral error of the trail head from its lane line (tests). */
  static laneError(v) {
    const cur = v.cur;
    cur.sample(_S);
    const t = v.trail;
    return Math.hypot(_S.x - t.x[t.head], _S.z - t.z[t.head]);
  }
}

function wrapHours(h) {
  return ((((h + 12) % 24) + 24) % 24) - 12;
}

export { MODELS };
