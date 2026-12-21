/**
 * `TrafficSim`: the moving cars near the player on the street graph of `ctx.world.nav` (life.md §3.4).
 *
 * Pure: no three.js, no DOM. The traffic system (src/sim/traffic.js) feeds it the player, the clock and the
 * weather, steps it every frame and draws its cars; the tests drive it headless on the real graph.
 *
 * ```js
 * const sim = new TrafficSim(nav, { seed: 1, capacity: 250 });
 * sim.setArea(x, z, radius);                       // around the player
 * sim.setClock(hour, dayOfYear, { rain, snow, fog }, density);
 * sim.setPlayer(x, y, z, onFoot);
 * sim.isVisible = (x, y, z) => inViewAndNear;      // spawning and despawning avoid what the player sees
 * sim.step(dt);
 * for (const c of sim.cars) draw(c.x, c.y, c.z, c.yaw, c.pitch, c.look, c.spin, c.steer, c.lights);
 * ```
 *
 * Driving: the Intelligent Driver Model (Treiber) towards the leader of the occupancy register (cars of every
 * system: buses, trams, the player on foot), towards the stop line when the light is red or amber, the
 * junction is not free (`occupancy.junctionBlocked`: priority to the right, main roads, left turns give way),
 * pedestrians are on or (at a zebra) waiting at the crossing, or there is no room beyond the junction. Every
 * step is clamped to the gap, so two cars never overlap. Cars keep to their lane, change lanes to reach the
 * lane of their next turn (and leave a bus lane), slow down for turns, signal, brake (brake lamps) and hoot
 * at a player who stands in their way.
 *
 * The body follows the cursor like a trailer: the front bumper is on the lane line, the rear axle is pulled
 * after it, so the car cuts a corner the way a real one does and the front wheels steer by the curvature.
 *
 * Keeping the street near the player full: cars appear only out of sight, so a long straight avenue in view
 * would drain (its cars drive off, the ones that should replace them start far away and turn off on the way).
 * Twice a second the sim compares the cars on each stretch within `NEAR_R` of the player with the life.md
 * density of that stretch, and feeds the stretches that lack cars: a car appears on the stretch itself when
 * that spot is out of sight and the car then drives into sight, else upstream of it (the ways in, nearest and
 * straightest first: behind the player, round the corner, or beyond the visible distance ahead), so that it
 * drives into the empty stretch. A stretch within `INNER_R` that has drained
 * (beyond a red light) is fed even while queues elsewhere hold the near stretches' share (up to DRAINED_OVER
 * times it), preferably by a turn in from an approach that has green. The extra cars are balanced by taking
 * away unseen ones far from the player (the ordinary excess rule; at the cap a fed car takes the place of the
 * farthest unseen one at once). A car fed upstream follows the way it was fed along, so that it really arrives.
 *
 * Arriving (the first step, a jump of the area, `arrive()` on a teleport): the stretches within `NEAR_R` get their
 * cars at once, on their lanes at the density of the hour, a standing queue from the stop line where the light
 * shows red, else cars spaced by the car-following gap at the speed that gap allows (`_fillNear`); the rest of
 * the area is filled at random.
 *
 * Out of sight includes hidden behind a house: `sim.isOccluded(x, y, z, hx, hz, L)` (optional, a few rays against
 * the walls of the collision system, see traffic/occlusion.js) lets a car appear or go inside the view cone where
 * the buildings hide it. It is asked only for spots `isVisible` calls seen, at most `OCC_PER_STEP` times a step.
 */
import { LaneCursor, EV_HELD } from '../nav/cursor.js';
import { createLeaderInfo, createBlockInfo } from '../nav/occupancy.js';
import { createConnection } from '../nav/graph.js';
import { LIGHT, MOVER, DE, EDGE, NODE } from '../nav/const.js';
import { Rng, seedFrom } from '../../core/rng.js';
import { BODY, pickMovingVehicle, rearAxleZ } from '../vehicles/catalog.js';
import { laneDensity, streetTier, carFactor, weatherFactor } from './clock.js';

/** Light bits (same values as vehicles/batch.js `LIGHTS`). */
const L_LOW = 1;
const L_BRAKE = 2;
const L_LEFT = 4;
const L_RIGHT = 8;
const L_BEACON = 16;
const L_TAXI = 64;

/** Why a car brakes or stands (`car.why`), for the debug view and the tests. */
export const WHY = Object.freeze({ FREE: 0, LEADER: 1, LIGHT: 2, JUNCTION: 3, ROOM: 4, MERGE: 5, GEO: 6, PEDS: 7, PLAYER: 8, HELD: 9, SIGN: 10 });

/** Stretches whose middle is within this distance of the player are kept at their density (see the header). */
const NEAR_R = 220;
/** ... and this inner part is checked on its own, so that a queue further off does not hide an empty street. */
const INNER_R = 100;
/**
 * Feeding spawns: never closer to the player than this, at most this many hops / metres upstream, and at most
 * this many ways in tried for one car (a square or a roundabout upstream is a tangle of short edges in sight).
 */
const FEED_MIN_D = 30;
const FEED_HOPS = 7;
const FEED_UPSTREAM = 420;
const FEED_EDGES = 32;
/**
 * A drained stretch within INNER_R is fed while all near stretches hold less than this times their share (the
 * queues at red lights near the player hold the rest of it).
 */
const DRAINED_OVER = 1.5;
/** Occlusion queries a step at most (each is up to three rays, see traffic/occlusion.js). */
const OCC_PER_STEP = 16;
/** Arrival fill: never closer to a player on foot than this (metres, body centre). */
const FILL_PLAYER_CLEAR = 4;
/** Arrival fill, amber or red ahead: a queue at standstill, cars this far apart (bumper to bumper, metres). */
const QUEUE_GAP = [2.0, 3.0];

/** IDM parameters (life.md §3.4: urban driving, 0.9..1.5 s headways). */
const S0 = 2.0; // jam distance, metres
const B_COMF = 2.2; // comfortable deceleration, m/s²
const A_MIN = -9; // emergency
const LOOK = 70; // metres ahead at which the next edge is chosen
const LANE_FREE_AHEAD = 5;
/**
 * Seconds a car waits for another one in its way (outside the lane order) before the lock is broken: out of the
 * player's sight the car is taken away, in sight it drives through after GEO_GIVE_UP_SEEN.
 */
const GEO_GIVE_UP = 12;
const GEO_GIVE_UP_SEEN = 30;
const STUCK_S = 150; // a car not visible that has stood this long is taken away
/**
 * Patience, seconds of standing: after it a driver squeezes into the queue beyond a junction without waiting for
 * room for the whole body, and after 1.5 times it forces their way through a junction whose priority keeps them
 * waiting (a jam at the peak otherwise locks for good in the junction clusters of the centre). Lights are obeyed
 * always.
 */
const PATIENCE = 90;
/** Lateral acceleration in turns, m/s². */
const A_LAT = 2.6;

/** Spatial hash of the cars: cell size, metres, and bucket count. */
const CELL = 10;
const HASH = 1024;

function hashCell(i, j) {
  return (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) & (HASH - 1);
}

/**
 * Does the body of `c` stretched `ext` metres forwards overlap the body of `o`? Separating-axis test of two
 * oriented rectangles; the probe is 0.1 m narrower than the car, so neighbours in their own lanes never hit.
 */
export function probeHits(c, ext, o) {
  const ax = c.bx;
  const az = c.bz;
  const bx = o.bx;
  const bz = o.bz;
  const cx = c.x + ax * (ext / 2);
  const cz = c.z + az * (ext / 2);
  const dx = o.x - cx;
  const dz = o.z - cz;
  const aL = c.L / 2 + ext / 2;
  const aW = c.W / 2 - 0.05;
  const bL = o.L / 2;
  const bW = o.W / 2;
  // axis 1: c forward
  let ra = aL;
  let rb = bL * Math.abs(bx * ax + bz * az) + bW * Math.abs(-bz * ax + bx * az);
  if (Math.abs(dx * ax + dz * az) > ra + rb) return false;
  // axis 2: c right
  ra = aW;
  rb = bL * Math.abs(-bx * az + bz * ax) + bW * Math.abs(bz * az + bx * ax);
  if (Math.abs(-dx * az + dz * ax) > ra + rb) return false;
  // axis 3: o forward
  ra = aL * Math.abs(ax * bx + az * bz) + aW * Math.abs(-az * bx + ax * bz);
  if (Math.abs(dx * bx + dz * bz) > ra + bL) return false;
  // axis 4: o right
  ra = aL * Math.abs(-ax * bz + az * bx) + aW * Math.abs(az * bz + ax * bx);
  if (Math.abs(-dx * bz + dz * bx) > ra + bW) return false;
  return true;
}

const _S = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
const _S2 = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
const _hit = { de: -1, lane: 0, offset: 0, dist: 0, s: 0 };
const _lead = createLeaderInfo();
const _info = createLeaderInfo();
const _block = createBlockInfo();

/**
 * @typedef {Object} TrafficCar
 * @property {number} id occupancy mover id
 * @property {LaneCursor} cur
 * @property {{type: number, colour: number, accent: number, livery: number, metallic: boolean, dirt: number, beacon: boolean}} look
 * @property {number} x @property {number} y @property {number} z centre of the footprint on the ground (world)
 * @property {number} yaw radians (0 faces -Z) @property {number} pitch nose up @property {number} v speed m/s
 * @property {number} spin wheel angle @property {number} steer front wheel angle (right positive)
 * @property {number} lights `LIGHTS.*` bits @property {number} seed 0..1
 * @property {boolean} tunnel on a tunnel edge: simulate, do not draw
 */

class Car {
  constructor(g) {
    this.cur = new LaneCursor(g);
    this.id = -1;
    this.serial = 0;
    this.look = null;
    this.type = 0;
    this.L = 4.5;
    this.W = 1.8;
    this.wb = 2.7;
    this.rw = 0.32;
    /** Front bumper to rear axle, metres. */
    this.dRA = 3.5;
    this.v = 0;
    this.acc = 0;
    this.v0f = 1;
    this.T = 1.2;
    this.aMax = 1.6;
    this.fx = 0;
    this.fy = 0;
    this.fz = 0;
    this.rx = 0;
    this.rz = 0;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.hx = 0;
    this.hz = -1;
    /** Unit heading of the body (front minus rear axle). */
    this.bx = 0;
    this.bz = -1;
    this.spin = 0;
    this.steer = 0;
    this.lights = 0;
    this.seed = 0;
    this.wantLane = -1;
    this.laneT = 0;
    this.commitDe = -1;
    this.stoppedAt = -1;
    this.zebraYield = true;
    this.vTurn = 99;
    this.turnSign = 0;
    this.leaving = false;
    this.wait = 0;
    this.playerWait = 0;
    this.hornT = 0;
    this.tunnel = false;
    this.cls = 0;
    this.lin = null;
    this.held = 0;
    this.age = 0;
    this._idx = -1;
    this.why = 0;
    this.blockedBy = -1;
    this.geoWait = 0;
    this.next2 = -1;
    /** Fed upstream of an empty stretch near the player and not there yet (see `_nearDeficit`). */
    this.fed = false;
    this.fedT = 0;
    /** Seconds without real progress (creeping counts as standing); drives the patience rules. */
    this.stall = 0;
    /** Was the car in the player's sight at the last step (`isVisible`). */
    this.seen = false;
    /** A fed car's way to the stretch it was fed for: directed edges, `routeI` the next one to take. */
    this.route = null;
    this.routeN = 0;
    this.routeI = 0;
  }
}

export class TrafficSim {
  /**
   * @param {Object} nav `ctx.world.nav` (or `createNav(...)`): streets, occupancy, signals, router
   * @param {{seed?: number, capacity?: number}} [opts]
   */
  constructor(nav, opts = {}) {
    this.nav = nav;
    this.g = nav.streets;
    this.occ = nav.occupancy;
    this.signals = nav.signals;
    this.router = nav.router;
    /** Hard cap of moving cars. */
    this.capacity = opts.capacity || 250;
    this.rng = new Rng(seedFrom('traffic', opts.seed || 1));
    /** @type {TrafficCar[]} active cars */
    this.cars = [];
    this._pool = [];
    this._byId = [];
    this._serial = 0;
    this.time = 0;
    // area
    this.cx = 0;
    this.cz = 0;
    this.radius = 350;
    /** Radius actually filled (shrunk when the target would exceed the cap). */
    this.effRadius = 350;
    this._areaX = Infinity;
    this._areaZ = Infinity;
    this._areaR = 0;
    this._cand = new Int32Array(4096);
    this._candDe = new Int32Array(8192);
    this._candW = new Float64Array(8192);
    this._candN = 0;
    this._candTotal = 0;
    this._laneMetres = 0;
    // stretches near the player: candidate index of every directed edge (-1: not a candidate), the near ones,
    // their cars now and how many are missing (cumulative, for a weighted pick)
    this._candIdx = new Int32Array(this.g.edgeCount * 2).fill(-1);
    this._nearC = new Int32Array(1024);
    this._nearN = 0;
    this._nearCount = new Float32Array(1024);
    this._nearInner = new Uint8Array(1024);
    /** 1 for a candidate (index of `_candDe`) that is in the near list. */
    this._isNear = new Uint8Array(8192);
    /** While filling an arrival at random: leave the near stretches (`_fillNear` did them) alone. */
    this._skipNear = false;
    this._drainFeed = false;
    this._defW = new Float64Array(1024);
    this._defTotal = 0;
    this._netMissing = 0;
    this._feedT = 0;
    /** Feed the stretches near the player (see the header); off: the plain uniform spawning. */
    this.feed = true;
    /** Lowest lane of each directed edge clear of an opposing carriageway (-1: not worked out yet). */
    this._innerLane = new Int8Array(this.g.edgeCount * 2).fill(-1);
    // clock
    this.hour = 13;
    this.dayOfYear = 172;
    this.weather = { rain: 0, snow: 0, fog: 0 };
    this.density = 1;
    this.speedFactor = 1;
    this.lowBeams = false;
    this.wetness = 0;
    /** Target number of moving cars right now. */
    this.target = 0;
    // player
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.playerOn = false;
    /** `(x, y, z) => boolean`: would a car appearing or vanishing here be seen? Default: never. */
    this.isVisible = null;
    /**
     * `(x, y, z, hx, hz, L) => boolean`, optional: is a body (centre on the ground, unit heading, length) that
     * `isVisible` calls seen hidden behind a house? Asked at most OCC_PER_STEP times a step.
     */
    this.isOccluded = null;
    this._occBudget = 0;
    /** The next step is an arrival (`arrive()`): the near stretches are filled afresh. */
    this._arrive = false;
    /** The ways upstream of the current feed, breadth first (see `_feed`): edge, parent entry, hops, metres. */
    this._fqDe = new Int32Array(FEED_EDGES);
    this._fqPar = new Int16Array(FEED_EDGES);
    this._fqHop = new Uint8Array(FEED_EDGES);
    this._fqDist = new Float32Array(FEED_EDGES);
    this._fqScore = new Float32Array(FEED_EDGES);
    /** Called when a car appears (`(car) => void`), e.g. to cache colours. */
    this.onSpawn = null;
    /** Called when a car is removed. */
    this.onRemove = null;
    /** Horns since the last `takeHorns`: car objects (at most 8). */
    this.horns = [];
    this._initial = true;
    this._clockT = 0;
    this.stats = { hardStops: 0, spawned: 0, removed: 0, stuck: 0, maxWait: 0, held: 0, blockedByPlayer: 0, failedSpawns: 0, fed: 0, nearMissing: 0, filled: 0, swapped: 0, occTests: 0, occHidden: 0 };
    this._areaCb = { cx: 0, cz: 0, radius: 0 };
    /** Pull the traffic gently back towards the area (only a wide circle). */
    this.pull = true;
    this.roomRule = true;
    this.geoSkipWaiting = false;
    /** Patience rules (see PATIENCE). */
    this.patienceRoom = true;
    this.patienceJunction = false;
    this.patience = PATIENCE;
    this._hHead = new Int32Array(HASH);
    this._hNext = new Int32Array(512);
    this._geoSpeed = 0;
    this._geoId = -1;
    this._setbacks = new Float32Array(this.g.edgeCount * 2).fill(-1);
    /** Per node: 1 when standing in it is in someone's way (`_boxNode`), 0 not, -1 not worked out yet. */
    this._box = new Int8Array(this.g.nodeCount).fill(-1);
    this._conn = createConnection();
    this._pts = new Float32Array(8192);
    this._probe = { x: 0, z: 0, bx: 0, bz: -1, L: 4, W: 2 };
  }

  /* ------------------------------------------------------------------------------------------- inputs */

  /** Centre and radius of the simulated area (the player). A jump of more than a radius refills the area. */
  setArea(x, z, radius) {
    if (Math.hypot(x - this.cx, z - this.cz) > Math.max(250, radius)) this._initial = true;
    this.cx = x;
    this.cz = z;
    this.radius = radius;
  }

  /**
   * The master clock and the density setting.
   * @param {number} hour @param {number} dayOfYear @param {{rain?: number, snow?: number, fog?: number}} weather
   * @param {number} density setting multiplier (1 = life.md numbers)
   * @param {{lowBeams?: boolean, wetness?: number}} [env]
   */
  setClock(hour, dayOfYear, weather, density, env) {
    this.hour = hour;
    this.dayOfYear = dayOfYear;
    this.weather.rain = weather.rain || 0;
    this.weather.snow = weather.snow || 0;
    this.weather.fog = weather.fog || 0;
    this.density = density;
    if (env) {
      this.lowBeams = !!env.lowBeams;
      this.wetness = env.wetness || 0;
    }
  }

  /**
   * The player arrived (a teleport): at the next step the stretches near them get their cars at once (see the
   * header), whatever the distance of the jump.
   */
  arrive() {
    this._initial = true;
    this._arrive = true;
  }

  /** Where the player is; `onFoot` false (flying, in a vehicle) makes the cars ignore them. */
  setPlayer(x, y, z, onFoot) {
    this.px = x;
    this.py = y;
    this.pz = z;
    this.playerOn = onFoot;
  }

  /** Horns sounded since the last call (cars), and clear the list. */
  takeHorns(out) {
    for (const c of this.horns) out.push(c);
    this.horns.length = 0;
    return out;
  }

  /* --------------------------------------------------------------------------------------------- area */

  _refreshArea() {
    const g = this.g;
    const R = this.radius;
    for (let k = 0; k < this._candN; k++) {
      this._candIdx[this._candDe[k]] = -1;
      this._isNear[k] = 0;
    }
    this._nearN = 0;
    const n = g.edgesInRadius(this.cx, this.cz, R, this._cand, 3);
    let laneM = 0;
    let k = 0;
    let total = 0;
    // weights: moving cars per metre of lane x lane metres; the target is their sum (x the clock)
    for (let i = 0; i < n; i++) {
      const e = this._cand[i];
      if (g.edgeFlags[e] & (EDGE.PRIVATE | EDGE.GATED)) continue;
      const dens = laneDensity(g, e) / 100;
      if (dens <= 0) continue;
      const len = g.edgeLen[e];
      for (let dir = 0; dir < 2; dir++) {
        const de = 2 * e + dir;
        if (!(g.deFlags[de] & DE.PUBLIC) || !(g.deFlags[de] & DE.DRIVE)) continue;
        const lanes = g.carLanes(de);
        const usable = g.laneEnd(de) - g.laneStart(de);
        if (lanes <= 0 || usable < 8) continue;
        // only the part of the edge inside the circle counts (roughly: the edge's midpoint distance)
        const w = lanes * usable * dens;
        if (k >= this._candDe.length) break;
        this._candDe[k] = de;
        this._candIdx[de] = k;
        total += w;
        this._candW[k] = total;
        laneM += lanes * usable;
        // near the player: the middle of the usable lane within NEAR_R
        if (this._nearN < this._nearC.length) {
          g.sample(de, (g.laneStart(de) + g.laneEnd(de)) / 2, 0, _S, 1);
          const dm = Math.hypot(_S.x - this.cx, _S.z - this.cz);
          if (dm < NEAR_R) {
            this._nearInner[this._nearN] = dm < INNER_R ? 1 : 0;
            this._nearC[this._nearN++] = k;
            this._isNear[k] = 1;
          }
        }
        k++;
      }
    }
    this._candN = k;
    this._candTotal = total;
    this._laneMetres = laneM;
    this._areaX = this.cx;
    this._areaZ = this.cz;
    this._areaR = R;
  }

  _updateTarget() {
    const f = carFactor(this.hour, this.dayOfYear, this.weather) * this.density;
    this.speedFactor = weatherFactor(this.weather).speed;
    // the edges are cut by the circle only roughly: scale by the share of the area really inside
    let t = this._candTotal * f;
    this.effRadius = this.radius;
    if (t > this.capacity) {
      // fill a smaller circle at the true density rather than a thin crowd everywhere
      this.effRadius = this.radius * Math.sqrt(this.capacity / t);
      t = this.capacity;
    }
    this.target = Math.round(t);
    this._nearDeficit(f);
  }

  /** Count the cars on the stretches near the player and how many each one lacks (`f`: cars per weight). */
  _nearDeficit(f) {
    const N = this._nearN;
    const cnt = this._nearCount;
    for (let i = 0; i < N; i++) cnt[i] = 0;
    // a stretch's cars: those whose front is on it (index of the near list by candidate index); a car fed
    // upstream counts for the near stretches until it gets there (or for 40 s)
    let inFlight = 0;
    let have = 0;
    let standing = 0;
    for (const c of this.cars) {
      const k = this._candIdx[c.cur.de];
      // (a car fed along a way keeps counting while it is on that way, up to two minutes: else the feeding goes
      // on behind a jam upstream and only lengthens it)
      const routed = c.route !== null && c.routeI < c.routeN;
      if (c.fed && this.time - c.fedT > (routed ? 120 : 40)) c.fed = false;
      if (c.fed && routed) {
        // still on its way to the stretch it was fed for (not counted for the ones it passes)
        inFlight++;
        continue;
      }
      if (k < 0) {
        if (c.fed) inFlight++;
        continue;
      }
      // near list entries are in candidate order: binary search
      let lo = 0;
      let hi = N - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this._nearC[mid] < k) lo = mid + 1;
        else hi = mid;
      }
      if (N > 0 && this._nearC[lo] === k) {
        cnt[lo]++;
        have++;
        if (c.v < 1) standing++;
        c.fed = false;
      } else if (c.fed) inFlight++;
    }
    let wantAll = 0;
    let wantIn = 0;
    let haveIn = 0;
    for (let i = 0; i < N; i++) {
      const k = this._nearC[i];
      const w = this._candW[k] - (k > 0 ? this._candW[k - 1] : 0);
      wantAll += w * f;
      if (this._nearInner[i]) {
        wantIn += w * f;
        haveIn += cnt[i];
      }
    }
    // feed only while the near stretches as a whole lack cars (queues at the lights hold the surplus of some),
    // or the inner ones do: then only those are fed
    const netAll = wantAll - have - inFlight;
    const netIn = wantIn - haveIn - 0.5 * inFlight;
    let net = Math.max(netAll, netIn);
    // what the inner stretches that lack cars lack: one of them may be empty while the queue on another holds
    // its cars (the stretch drained beyond a red light, right in front of the player)
    let innerMiss = 0;
    for (let i = 0; i < N; i++) {
      if (!this._nearInner[i]) continue;
      const k = this._nearC[i];
      const miss = (this._candW[k] - (k > 0 ? this._candW[k - 1] : 0)) * f - cnt[i];
      if (miss > 0.5) innerMiss += miss;
    }
    // ... those are fed as well, up to DRAINED_OVER times the share of the near stretches as a whole; cars
    // standing in the queues are not counted there (a queue packs a stretch's cars many times denser than
    // moving traffic does, and the cross street that has green turns cars into the drained stretch)
    // ... and the cars already on their way there cover what they lack (also when a jam holds them up)
    const moving = have - standing + inFlight;
    const drained = net < 1 && innerMiss - inFlight >= 1.5 && moving < wantAll * DRAINED_OVER;
    if (drained) net = Math.min(innerMiss - inFlight, wantAll * DRAINED_OVER - moving);
    // (fed then only by ways that have green now: a car fed behind a red light would only join the queue)
    this._drainFeed = drained;
    const innerOnly = netIn >= 1 || drained;
    let total = 0;
    for (let i = 0; i < N; i++) {
      const k = this._nearC[i];
      const w = this._candW[k] - (k > 0 ? this._candW[k - 1] : 0);
      // a stretch lacks a car when it should hold at least half a car more than it does
      const miss = w * f - cnt[i];
      if (miss > 0.5 && (!innerOnly || this._nearInner[i])) total += miss;
      this._defW[i] = total;
    }
    this._defTotal = net >= 1 ? total : 0;
    this._netMissing = net;
    this.stats.nearMissing = Math.round(net);
  }

  /* ------------------------------------------------------------------------------------------- spawning */

  _pickCandidate(u) {
    const W = this._candW;
    const n = this._candN;
    if (n === 0) return -1;
    const x = u * this._candTotal;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (W[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    return this._candDe[lo];
  }

  _alloc() {
    const c = this._pool.pop() || new Car(this.g);
    return c;
  }

  /**
   * Try to put one car somewhere in the area (or on `forceDe`, out of sight and at least `minD` from the
   * player; with `ahead`, only where the way on along that stretch comes into sight). @returns {boolean}
   */
  _spawnOne(initial, forceDe = -1, minD = 0, ahead = false) {
    const g = this.g;
    const r = this.rng;
    const de = forceDe >= 0 ? forceDe : this._pickCandidate(r.next());
    if (de < 0) return false;
    if (this._skipNear && this._isNear[this._candIdx[de]]) return false;
    const lanes = g.carLanes(de);
    const lane = lanes > 1 ? r.int(Math.min(lanes - 1, this._inner(de)), lanes - 1) : 0;
    const look = pickMovingVehicle(r, {
      hour: this.hour,
      dayOfYear: this.dayOfYear,
      wetness: this.wetness,
      tier: streetTier(g, de >> 1),
      nevsky: g.nameOf(de >> 1) === 'Невский проспект',
    });
    const body = BODY[look.type];
    const L = body.L;
    const s0 = g.laneStart(de) + L + 1;
    const s1 = g.stopS(de) - 4;
    if (s1 <= s0) return false;
    const s = r.range(s0, s1);
    g.sample(de, s, g.laneOffset(de, lane), _S, 1);
    const d = Math.hypot(_S.x - this.cx, _S.z - this.cz);
    if (d > (forceDe >= 0 ? this.effRadius * 1.2 : this.effRadius)) return false;
    if (minD > 0 && Math.hypot(_S.x - this.px, _S.z - this.pz) < minD) return false;
    if (!initial && this.isVisible && this.isVisible(_S.x, _S.y, _S.z) && !this._hidden(_S.x - _S.hx * (L / 2), _S.y, _S.z - _S.hz * (L / 2), _S.hx, _S.hz, L)) return false;
    // fed for the part of the stretch in sight: a car put down beyond that part (behind the player, say) would
    // count for the stretch and drive away unseen
    if (ahead && !this._seenAhead(de, lane, s, s1 + 4)) return false;
    // room: nobody from L + 8 m behind to 8 m ahead, in this lane
    const back = L + 8;
    if (this.occ.leader(de, lane, s - back, -1, _info)) {
      const rear = _info.gap + (s - back);
      if (rear < s + 8) return false;
      // a car fed for a drained stretch does not join a standing queue: it would not get there
      if (this._drainFeed && forceDe >= 0 && rear < s + 40 && _info.speed < 1.5) return false;
    }
    // and no car of mine (other edges, other lanes) where its body would stand
    {
      const hx = _S.hx;
      const hz = _S.hz;
      const x = _S.x - hx * (L / 2);
      const z = _S.z - hz * (L / 2);
      const probe = this._probe;
      probe.x = x;
      probe.z = z;
      probe.bx = hx;
      probe.bz = hz;
      probe.L = L + 4;
      probe.W = body.W + 0.6;
      for (let i = 0; i < this.cars.length; i++) {
        const o = this.cars[i];
        if (Math.abs(o.x - x) > 12 || Math.abs(o.z - z) > 12) continue;
        if (carsOverlap(probe, o, 0)) return false;
      }
    }
    const c = this._addCar(de, lane, s, look);
    // starting speed: what the gap ahead allows
    const vmax = this._vmax(c);
    let v = vmax * r.range(0.5, 0.9);
    if (this.occ.leader(de, lane, s, c.id, _info)) v = Math.min(v, Math.max(0, (_info.gap - S0) / 2));
    c.v = initial ? v : Math.min(v, 6);
    c.cur.report(this.occ, c.id, c.v);
    if (this.onSpawn) this.onSpawn(c);
    return true;
  }

  /** True when some point of lane `lane` of `de` from `s0` on to `s1` is in sight (sampled every 12 m). */
  _seenAhead(de, lane, s0, s1) {
    if (!this.isVisible) return false;
    const g = this.g;
    const off = g.laneOffset(de, lane);
    for (let q = s0 + 6; q <= s1; q += 12) {
      g.sample(de, q, off, _S2, 1);
      if (this.isVisible(_S2.x, _S2.y, _S2.z)) return true;
    }
    return false;
  }

  /**
   * A new car standing on lane `lane` of `de` with its front bumper at `s` (speed 0: set `c.v` and report it).
   * The caller has checked the room. @returns {Car}
   */
  _addCar(de, lane, s, look) {
    const r = this.rng;
    const body = BODY[look.type];
    const L = body.L;
    const c = this._alloc();
    c.look = look;
    c.type = look.type;
    c.L = L;
    c.W = body.W;
    c.wb = body.wb;
    c.rw = body.rw;
    c.cls = body.cls === 'car' ? 0 : body.cls === 'van' ? 1 : 2;
    c.dRA = L / 2 + rearAxleZ(body);
    c.serial = ++this._serial;
    c.seed = r.next();
    // drivers differ: desired speed, headway, acceleration (vans and trucks are slower)
    c.v0f = r.range(0.88, 1.12) * (c.cls === 2 ? 0.85 : 1);
    c.T = r.range(0.9, 1.5);
    c.aMax = (c.cls === 0 ? r.range(1.4, 2.2) : r.range(1.0, 1.4));
    c.zebraYield = r.next() < 0.85;
    c.id = this.occ.add(MOVER.CAR, L, body.W);
    this._byId[c.id] = c;
    c.cur.place(de, lane, s);
    c.cur.ahead = null;
    c.wantLane = -1;
    c.laneT = r.range(0, 2);
    c.commitDe = -1;
    c.stoppedAt = -1;
    c.vTurn = 99;
    c.turnSign = 0;
    c.leaving = false;
    c.wait = 0;
    c.playerWait = 0;
    c.stall = 0;
    c.hornT = 0;
    c.held = 0;
    c.age = 0;
    c.geoWait = 0;
    c.seen = false;
    c.fed = false;
    c.fedT = 0;
    c.routeN = 0;
    c.routeI = 0;
    c.next2 = -1;
    c.steer = 0;
    c.spin = r.next() * 6.28;
    c.v = 0;
    c.acc = 0;
    c.cur.report(this.occ, c.id, c.v);
    c.cur.sample(_S);
    c.fx = _S.x;
    c.fy = _S.y;
    c.fz = _S.z;
    c.hx = _S.hx;
    c.hz = _S.hz;
    c.rx = _S.x - _S.hx * c.dRA;
    c.rz = _S.z - _S.hz * c.dRA;
    this._pose(c, 0, 0);
    this.cars.push(c);
    this.stats.spawned++;
    return c;
  }

  /** Is a body the player's view cone holds hidden behind a house? (`isOccluded`, within the step's budget) */
  _hidden(x, y, z, hx, hz, L) {
    if (!this.isOccluded || this._occBudget <= 0) return false;
    this._occBudget--;
    this.stats.occTests++;
    if (!this.isOccluded(x, y, z, hx, hz, L)) return false;
    this.stats.occHidden++;
    return true;
  }

  /**
   * Arrival: the stretches near the player get their cars at once, at the density of the hour (`f`: cars per
   * weight), on the lanes a car may start in. Where the light ahead shows red or amber the lane's cars stand in a
   * queue from the stop line; elsewhere they are spread along the lane, each at the speed its gap and the stop
   * line allow (so nobody brakes hard on the first frame). Clear of the player on foot and of the cars there.
   * @returns {number} cars placed
   */
  _fillNear(f) {
    const g = this.g;
    const r = this.rng;
    const sig = this.signals;
    let placed = 0;
    for (let i = 0; i < this._nearN; i++) {
      const k = this._nearC[i];
      const de = this._candDe[k];
      const want = (this._candW[k] - (k > 0 ? this._candW[k - 1] : 0)) * f;
      if (want <= 0) continue;
      const lanes = g.carLanes(de);
      if (lanes <= 0) continue;
      const lo = lanes > 1 ? Math.min(lanes - 1, this._inner(de)) : 0;
      const share = want / (lanes - lo);
      const st = sig ? sig.vehicle(de) : LIGHT.NONE;
      const red = st === LIGHT.RED || st === LIGHT.RED_AMBER || st === LIGHT.AMBER;
      // the first front bumper stands short of the stop line (and of the curves of other approaches)
      const sTop = g.stopS(de) - this._setback(de) - 0.3;
      const sMin = g.laneStart(de) + 0.5;
      const tier = streetTier(g, de >> 1);
      const nevsky = g.nameOf(de >> 1) === 'Невский проспект';
      for (let lane = lo; lane < lanes; lane++) {
        let n = Math.floor(share + r.next());
        if (n <= 0) continue;
        // free road: n equal slots along the lane, a car somewhere in each; red: a queue at the stop line
        const slot = (sTop - sMin) / n;
        let front = red ? sTop - r.range(0, 0.8) : sTop - r.range(0, Math.max(0, slot - 6));
        for (let q = 0; q < n; q++) {
          const look = pickMovingVehicle(r, { hour: this.hour, dayOfYear: this.dayOfYear, wetness: this.wetness, tier, nevsky });
          const body = BODY[look.type];
          const L = body.L;
          if (front - L < sMin) break;
          const s = front;
          // where the next one's front will stand (also when this slot is skipped)
          front = red ? s - L - r.range(QUEUE_GAP[0], QUEUE_GAP[1]) : Math.min(s - L - S0 - 1.5, sTop - slot * (q + 1) - r.range(0, Math.max(0, slot - L - S0 - 1.5)));
          g.sample(de, s, g.laneOffset(de, lane), _S, 1);
          const x = _S.x - _S.hx * (L / 2);
          const z = _S.z - _S.hz * (L / 2);
          if (this.playerOn && Math.hypot(x - this.px, z - this.pz) < FILL_PLAYER_CLEAR + L / 2) continue;
          // room in the lane (a car already there, a bus of another system) and nothing of mine in the way
          if (this.occ.leader(de, lane, s - L - 1.5, -1, _info) && _info.gap < L + 1.5 + 1) continue;
          const probe = this._probe;
          probe.x = x;
          probe.z = z;
          probe.bx = _S.hx;
          probe.bz = _S.hz;
          probe.L = L + 1;
          probe.W = body.W + 0.3;
          let hit = false;
          for (let m = 0; m < this.cars.length && !hit; m++) {
            const o = this.cars[m];
            if (Math.abs(o.x - x) > 12 || Math.abs(o.z - z) > 12) continue;
            if (carsOverlap(probe, o, 0)) hit = true;
          }
          if (hit) continue;
          const c = this._addCar(de, lane, s, look);
          if (!red) {
            // the speed the gap allows (IDM equilibrium: gap = S0 + v T), and stopping at the line if need be
            let v = this._vmax(c) * r.range(0.7, 0.95);
            if (this.occ.leader(de, lane, s, c.id, _info)) v = Math.min(v, Math.max(0, (_info.gap - S0) / c.T), _info.speed + Math.max(0, _info.gap - S0) / 3);
            const toStop = sTop - s;
            if (st !== LIGHT.GREEN) v = Math.min(v, Math.sqrt(2 * B_COMF * Math.max(0, toStop)));
            c.v = v;
            c.cur.report(this.occ, c.id, c.v);
          }
          if (this.onSpawn) this.onSpawn(c);
          placed++;
        }
      }
    }
    this.stats.filled += placed;
    return placed;
  }

  /**
   * Feed a stretch near the player that lacks cars: a car on it where that is out of sight, else upstream on
   * the straight way in. @returns {boolean} a car appeared
   */
  _feed() {
    const g = this.g;
    const r = this.rng;
    const N = this._nearN;
    if (N === 0 || this._defTotal <= 0) return false;
    // which stretch: weighted by what it lacks
    const x = r.next() * this._defTotal;
    let lo = 0;
    let hi = N - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this._defW[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    const de0 = this._candDe[this._nearC[lo]];
    // a stretch partly in sight is fed where its cars then drive into sight
    const ahead0 = this._seenAhead(de0, 0, g.laneStart(de0) - 6, g.stopS(de0));
    for (let t = 0; t < 2; t++) if (this._spawnOne(false, de0, FEED_MIN_D, ahead0)) return true;
    // upstream: the drivable ways into it, breadth first, at each node the straightest first; at lights an
    // approach that has green now comes first (a turn in from the cross street while the avenue behind waits at
    // red: else the car would only join that queue)
    const qDe = this._fqDe;
    const qPar = this._fqPar;
    const qHop = this._fqHop;
    const qDist = this._fqDist;
    const qScore = this._fqScore;
    const sig = this.signals;
    qDe[0] = de0;
    qPar[0] = -1;
    qHop[0] = 0;
    qDist[0] = 0;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const de = qDe[head];
      if (head > 0 && this._spawnOne(false, de, FEED_MIN_D)) {
        // the way to the stretch it was fed for: the edges after this one, up to the stretch
        const c = this.cars[this.cars.length - 1];
        const n = qHop[head];
        if (!c.route || c.route.length < FEED_HOPS) c.route = new Int32Array(FEED_HOPS);
        for (let k = qPar[head], q = 0; k >= 0; k = qPar[k], q++) c.route[q] = qDe[k];
        c.routeN = n;
        c.routeI = 0;
        return true;
      }
      if (qHop[head] >= FEED_HOPS || qDist[head] >= FEED_UPSTREAM) continue;
      const node = g.startNode(de);
      const first = tail;
      for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1] && tail < FEED_EDGES; p++) {
        const inc = g.adj[p] ^ 1;
        if (inc === (de ^ 1) || inc === de) continue;
        const f = g.deFlags[inc];
        if (!(f & DE.DRIVE) || !(f & DE.PUBLIC) || g.carLanes(inc) <= 0) continue;
        if (g.edgeFlags[inc >> 1] & (EDGE.PRIVATE | EDGE.GATED)) continue;
        const tn = Math.abs(g.turn(inc, de));
        const st = sig ? sig.vehicle(inc) : LIGHT.NONE;
        const stop = st === LIGHT.RED || st === LIGHT.RED_AMBER || st === LIGHT.AMBER;
        if (tn > 2.2) continue;
        if (stop && this._drainFeed) continue;
        let seen = false;
        for (let k = 0; k < tail && !seen; k++) seen = qDe[k] === inc;
        if (seen) continue;
        // in order of score (insertion among this node's ways in)
        const score = tn + (stop ? 3 : 0);
        let k = tail++;
        while (k > first && qScore[k - 1] > score) {
          qDe[k] = qDe[k - 1];
          qScore[k] = qScore[k - 1];
          k--;
        }
        qDe[k] = inc;
        qScore[k] = score;
      }
      for (let k = first; k < tail; k++) {
        qPar[k] = head;
        qHop[k] = qHop[head] + 1;
        qDist[k] = qDist[head] + g.edgeLen[qDe[k] >> 1];
      }
    }
    return false;
  }

  _remove(i) {
    const c = this.cars[i];
    if (this.onRemove) this.onRemove(c);
    this.occ.remove(c.id);
    this._byId[c.id] = null;
    c.id = -1;
    const last = this.cars.pop();
    if (i < this.cars.length) this.cars[i] = last;
    this._pool.push(c);
    this.stats.removed++;
  }

  /** Remove every car (settings change, dispose). */
  clear() {
    while (this.cars.length) this._remove(this.cars.length - 1);
    this._initial = true;
  }

  /* -------------------------------------------------------------------------------------------- driving */

  _vmax(c) {
    const g = this.g;
    const de = c.cur.onConn ? c.cur.next : c.cur.de;
    let v = g.edgeSpeed[de >> 1] || 8.3;
    const k = g.className(de >> 1);
    if (k === 'living_street') v = Math.min(v, 5.5);
    else if (k === 'service') v = Math.min(v, 6);
    else if (k === 'residential' || k === 'unclassified') v = Math.min(v, 11);
    v *= c.v0f * this.speedFactor;
    if (c.cur.onConn) v = Math.min(v, c.vTurn);
    return v;
  }

  /** The interaction term of the IDM for an obstacle `gap` metres ahead moving at `vl` (add the free term). */
  _idm(c, v, gap, vl) {
    const dv = v - vl;
    const sStar = S0 + Math.max(0, v * c.T + (v * dv) / (2 * Math.sqrt(c.aMax * B_COMF)));
    const s = Math.max(gap, 0.05);
    return -c.aMax * (sStar / s) * (sStar / s);
  }

  /** Choose where to go at the end of the edge, and the lane for it. */
  _choose(c) {
    const g = this.g;
    const cur = c.cur;
    // no pull back into the area: a pull concentrates the flows on the middle, where the player is, and jams
    // it; cars that drive out are recycled into the area instead (at the true density, out of sight)
    const a = this._areaCb;
    a.cx = this.cx;
    a.cz = this.cz;
    a.radius = this.pull ? this.effRadius * 3 : 0;
    let nx = this._routeNext(c, cur.de);
    if (nx < 0) {
      nx = this.router.nextRandom(cur.de, this.rng.next(), a);
      // no U-turns across a dual carriageway unless there is nothing else
      for (let k = 0; k < 3 && nx >= 0 && Math.abs(this.g.turn(cur.de, nx)) > 2.5; k++) nx = this.router.nextRandom(cur.de, this.rng.next(), a);
    }
    if (nx < 0) {
      c.leaving = true;
      return;
    }
    cur.setNext(nx);
    this._planLane(c);
    // an edge too short to wait on: choose the move beyond it now, so that the car enters only when it can
    // drive through both junctions
    c.next2 = -1;
    if (this._short(nx, c.L) && !(g.nodeFlags[g.endNode(nx)] & NODE.BORDER)) {
      let n2 = this._routeNext(c, nx);
      if (n2 < 0) {
        n2 = this.router.nextRandom(nx, this.rng.next(), a);
        for (let k = 0; k < 3 && n2 >= 0 && Math.abs(g.turn(nx, n2)) > 2.5; k++) n2 = this.router.nextRandom(nx, this.rng.next(), a);
      }
      c.next2 = n2;
    }
  }

  /** The next edge of a fed car's way after `de` (-1: no way, or it no longer fits: then it is dropped). */
  _routeNext(c, de) {
    if (c.routeI >= c.routeN) return -1;
    const g = this.g;
    const nx = c.route[c.routeI];
    const f = g.deFlags[nx];
    if (g.startNode(nx) !== g.endNode(de) || nx === (de ^ 1) || !(f & DE.DRIVE) || !(f & DE.PUBLIC)) {
      c.routeN = 0;
      return -1;
    }
    c.routeI++;
    return nx;
  }

  _planLane(c) {
    const g = this.g;
    const cur = c.cur;
    const de = cur.de;
    const nx = cur.next;
    const t = g.turn(de, nx);
    c.turnSign = t > 0.5 ? 1 : t < -0.5 ? -1 : 0;
    // speed through the turn from the curve's radius (the legs to and from the node)
    const at = Math.abs(t);
    if (at < 0.2) c.vTurn = 99;
    else {
      const leg = Math.max(2, 0.5 * (g.deTrim[de] + g.laneStart(nx)));
      const R = Math.max(3.5, leg / Math.tan(Math.min(at, 2.6) / 2));
      c.vTurn = Math.max(2.5, Math.sqrt(A_LAT * R));
    }
    // the lane for the move, keeping out of a bus lane unless turning right from it
    let mask = g.lanesToward(de, nx);
    if (g.busLane(de) && c.turnSign <= 0) {
      const m2 = mask & ~(1 << (g.deLanes[de] - 1));
      if (m2) mask = m2;
    }
    // and out of the inside lanes that run into the opposing carriageway (see `_inner`)
    const inner = this._inner(de);
    if (inner > 0) {
      const m3 = mask & ~((1 << inner) - 1);
      if (m3) mask = m3;
    }
    this._arrival(c);
    if ((mask >> cur.lane) & 1) c.wantLane = -1;
    else {
      // nearest lane of the mask
      let best = -1;
      for (let k = 0; k < g.deLanes[de]; k++) if ((mask >> k) & 1 && (best < 0 || Math.abs(k - cur.lane) < Math.abs(best - cur.lane))) best = k;
      c.wantLane = best;
    }
  }

  /**
   * Lowest lane of `de` that keeps clear of an opposing carriageway. Where the two carriageways of a wide
   * avenue are drawn closer than their lanes need (Ligovsky at Vosstaniya Square: five and six lanes), the
   * inside lanes of the two directions lie on top of each other: cars keep out of them, except to turn left.
   */
  _inner(de) {
    let v = this._innerLane[de];
    if (v >= 0) return v;
    const g = this.g;
    const n = g.carLanes(de);
    const s0 = g.laneStart(de);
    const s1 = g.laneEnd(de);
    v = 0;
    for (let k = 0; k < n - 1; k++) {
      let hit = false;
      for (let q = 1; q <= 3 && !hit; q++) {
        g.sample(de, s0 + ((s1 - s0) * q) / 4, g.laneOffset(de, k), _S2, 1);
        const o = g.locate(_S2.x, _S2.z, -_S2.hx, -_S2.hz, 2.3, _hit, true);
        if (o >= 0 && o >> 1 !== de >> 1) hit = true;
      }
      if (!hit) break;
      v = k + 1;
    }
    this._innerLane[de] = Math.min(v, 127);
    return v;
  }

  /** Arrive beyond the junction in a lane clear of the opposing carriageway. */
  _arrival(c) {
    const cur = c.cur;
    const nx = cur.next;
    if (nx < 0) return;
    const inner = Math.min(this.g.deLanes[nx] - 1, this._inner(nx));
    if (cur.nextLane < inner) cur.nextLane = inner;
  }

  /** Re-choose a move the current lane allows (too late to change lanes). */
  _rechoose(c) {
    const g = this.g;
    const cur = c.cur;
    const node = g.endNode(cur.de);
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o === (cur.de ^ 1) || !(g.deFlags[o] & DE.DRIVE) || !(g.deFlags[o] & DE.PUBLIC)) continue;
      if ((g.lanesToward(cur.de, o) >> cur.lane) & 1) {
        if (o !== cur.next) c.routeN = 0;
        cur.setNext(o);
        this._planLane(c);
        c.wantLane = -1;
        return;
      }
    }
    c.wantLane = -1; // keep the move; the curve crosses the lanes
  }

  /** Is a lane change into `lane` safe now? */
  _laneFree(c, lane) {
    const cur = c.cur;
    const back = c.L + Math.max(5, c.v * 1.2);
    const from = cur.s - back;
    if (!this.occ.leader(cur.de, lane, from, c.id, _info)) return true;
    const rear = _info.gap + from;
    return rear > cur.s + Math.max(LANE_FREE_AHEAD, c.v * 0.8);
  }

  /**
   * Distance to where the car must stop for the junction ahead (Infinity when it may go). Sets `c.why` (a
   * `WHY` code) and `c.blockedBy` (the mover it waits for, -1 none).
   */
  _stopDistance(c) {
    const g = this.g;
    const cur = c.cur;
    if (cur.onConn) return Infinity;
    const de = cur.de;
    // the stop line, moved back where a waiting nose would stand in the curve of another approach
    const dStop = cur.toStop() - this._setback(de);
    const v = c.v;
    if (dStop > Math.max(45, (v * v) / (2 * B_COMF) + 25)) return Infinity;
    const nx = cur.next;
    if (nx < 0) {
      c.why = WHY.HELD;
      return Math.max(0, cur.toEnd());
    }
    if (dStop < -0.5 && c.commitDe !== de) c.commitDe = de;
    // committed (past the point where it could stop for the light): only the room beyond still counts
    const committed = c.commitDe === de;
    const node = g.endNode(de);
    let why = 0;
    let by = -1;
    const sig = this.signals;
    const occ = this.occ;
    if (!committed) {
      const st = sig ? sig.vehicle(de) : LIGHT.NONE;
      if (st === LIGHT.RED || st === LIGHT.RED_AMBER) why = WHY.LIGHT;
      else if (st === LIGHT.AMBER && (v * v) / (2 * B_COMF * 1.4) < dStop) why = WHY.LIGHT;
      if (!why && occ.pedsCrossing(de, nx) > 0) why = WHY.PEDS;
      if (!why && st === LIGHT.NONE && g.nodeFlags[node] & NODE.CROSSING && c.zebraYield && occ.pedsWaiting(de, nx) > 0) why = WHY.PEDS;
      // a stop sign: stand once
      if (!why && g.deFlags[de] & DE.STOP && c.stoppedAt !== de) why = WHY.SIGN;
      if (!why && g.degree(node) >= 3) {
        const eta = Math.max(0, cur.toEnd()) / Math.max(v, 2);
        const b = this._junctionBlocked(c, de, nx, eta);
        if (b >= 0) {
          why = WHY.JUNCTION;
          by = b;
        }
      }
    }
    // room beyond the junction for the whole body: never stand inside a junction box (the queue on the next
    // edge, and on a short edge between two close junctions the light at its end). Only where the box is in
    // anyone's way: a node where streams cross or a zebra; at a bend, a merge or a fork inside a junction drawn
    // as several nodes the queue just closes up (else every short link holds one car and the junction locks)
    const patience = this.patience * (0.8 + 0.4 * c.seed);
    if (why === WHY.JUNCTION && this.patienceJunction && c.stall > patience * 1.5) why = 0;
    if (!why && this.roomRule && this._boxNode(node)) {
      // an impatient driver (standing longer than their patience) squeezes in with half the body beyond the
      // junction and no longer looks two junctions ahead
      const impatient = this.patienceRoom && c.stall > patience;
      const ls = g.laneStart(nx);
      let limit = Infinity;
      if (occ.leader(nx, cur.nextLane, -1e6, c.id, _info) && !this._waitsForMe(_info.id, c)) {
        // where the last car beyond will stand at the latest if it brakes now
        const vl = _info.speed;
        limit = _info.gap - 1e6 - 1 + (vl * vl) / 6;
        by = _info.id;
      }
      if (sig && g.stopS(nx) - ls < c.L + 12 && sig.controls(nx)) {
        const st2 = sig.vehicle(nx);
        const need = (Math.max(0, dStop) + g.stopS(nx) - ls + c.L + 6) / Math.max(v, 4);
        if (!(st2 === LIGHT.GREEN && sig.greenLeft(nx) > need) && g.stopS(nx) < limit) {
          limit = g.stopS(nx);
          by = -1;
        }
      }
      if (limit - ls < (impatient ? c.L * 0.5 : c.L + 0.3)) why = WHY.ROOM;
      else by = -1;
      // through a short edge: the junction at its end must be free too, and there must be room beyond it
      if (!why && !impatient && c.next2 >= 0 && this._short(nx, c.L)) {
        const n2 = c.next2;
        const lane2 = g.laneInto(nx, cur.nextLane, n2);
        const eta2 = (Math.max(0, dStop) + g.laneEnd(nx) - ls + c.L) / Math.max(v, 3);
        const b = this._junctionBlocked(c, nx, n2, eta2);
        if (b >= 0) {
          why = WHY.JUNCTION;
          by = b;
        } else if (occ.leader(n2, lane2, -1e6, c.id, _info)) {
          const vl = _info.speed;
          if (_info.gap - 1e6 - 1 + (vl * vl) / 6 - g.laneStart(n2) < c.L + 0.3) {
            why = WHY.ROOM;
            by = _info.id;
          }
        }
        if (!why && sig && sig.controls(nx)) {
          const st2 = sig.vehicle(nx);
          if (st2 === LIGHT.RED || st2 === LIGHT.RED_AMBER || st2 === LIGHT.AMBER) why = WHY.ROOM;
        }
      }
    }
    if (!why && !committed) {
      const o = this._mergeYield(c);
      if (o) {
        why = WHY.MERGE;
        by = o.id;
      }
    }
    if (why) {
      c.why = why;
      c.blockedBy = by;
      // a committed car still stops before the junction box (on the zebra at worst)
      return Math.max(0, committed ? cur.toEnd() - 0.2 : dStop);
    }
    if (!committed && dStop < Math.max(1.5, v * 0.25)) c.commitDe = de;
    return Infinity;
  }

  /**
   * Is standing in `node` in someone's way: at least two ways in and two ways out (streams that cross), or a
   * pedestrian crossing? Cached per node.
   */
  _boxNode(node) {
    let v = this._box[node];
    if (v < 0) {
      const g = this.g;
      let inn = 0;
      let out = 0;
      for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
        const o = g.adj[p];
        if (g.deFlags[o] & DE.DRIVE) out++;
        if (g.deFlags[o ^ 1] & DE.DRIVE) inn++;
      }
      v = (inn >= 2 && out >= 2) || g.nodeFlags[node] & (NODE.CROSSING | NODE.CROSSING_SIGNALS) ? 1 : 0;
      this._box[node] = v;
    }
    return v === 1;
  }

  /** Is mover `id` a car of mine that stands still because the body of `c` is in its way? */
  _waitsForMe(id, c) {
    const o = this._byId[id];
    return !!o && o.id === id && o.why === WHY.GEO && o.blockedBy === c.id;
  }

  /** True when a car of length `L` cannot stand on `de` without reaching back into the junction behind. */
  _short(de, L) {
    const g = this.g;
    return g.stopS(de) - this._setback(de) - g.laneStart(de) < L + 0.3;
  }

  /**
   * Metres to stop short of `graph.stopS(de)` so that the nose of a waiting car stays out of the curves other
   * approaches drive through the junction (where the graph's junction setback is small, at sharp merges).
   * Computed once per directed edge, at most 6 m.
   */
  _setback(de) {
    let v = this._setbacks[de];
    if (v >= 0) return v;
    const g = this.g;
    const node = g.endNode(de);
    const conn = this._conn;
    const P = this._pts;
    let n = 0;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const inc = g.adj[p] ^ 1;
      if (inc === de || !(g.deFlags[inc] & DE.DRIVE) || !g.deLanes[inc]) continue;
      for (let li = 0; li < g.deLanes[inc]; li++) {
        for (let q = g.nodeAdj0[node]; q < g.nodeAdj0[node + 1]; q++) {
          const o = g.adj[q];
          if (o === (inc ^ 1) || !(g.deFlags[o] & DE.DRIVE) || !g.deLanes[o]) continue;
          g.connectLanes(inc, li, o, g.laneInto(inc, li, o), conn);
          const c = conn.p;
          for (let k = 0; k <= 16 && n < P.length - 2; k++) {
            const t = k / 16;
            const u = 1 - t;
            const b0 = u * u * u;
            const b1 = 3 * u * u * t;
            const b2 = 3 * u * t * t;
            const b3 = t * t * t;
            P[n++] = b0 * c[0] + b1 * c[2] + b2 * c[4] + b3 * c[6];
            P[n++] = b0 * c[1] + b1 * c[3] + b2 * c[5] + b3 * c[7];
          }
        }
      }
    }
    v = 0;
    const stop = g.stopS(de);
    for (let l = 0; l < g.deLanes[de]; l++) {
      let k = 0;
      for (; k <= 12; k++) {
        g.sample(de, stop - k * 0.5, g.laneOffset(de, l), _S, 0);
        // the front 1.8 m of a waiting car (a box) against a passing car (a disc of 1.05 m round each point
        // of its curve)
        const cx = _S.x - _S.hx * 0.9;
        const cz = _S.z - _S.hz * 0.9;
        let hit = false;
        for (let i = 0; i < n && !hit; i += 2) {
          const dx = P[i] - cx;
          const dz = P[i + 1] - cz;
          const a = Math.max(0, Math.abs(dx * _S.hx + dz * _S.hz) - 0.9);
          const b = Math.max(0, Math.abs(-dx * _S.hz + dz * _S.hx) - 0.95);
          if (a * a + b * b < 1.05 * 1.05) hit = true;
        }
        if (!hit) break;
      }
      v = Math.max(v, Math.min(6, k * 0.5));
    }
    this._setbacks[de] = v;
    return v;
  }

  /**
   * `occupancy.junctionBlocked` with what this system knows about its own cars: one of them that stands at
   * (or brakes for) its line for another reason (a red light, no room beyond the junction, a queue) is not
   * coming, so nobody waits for it; two that wait only for each other are untangled by who waited longer.
   * Movers of other systems (buses, trams) follow the register's own rules.
   * @returns {number} the mover to wait for, -1 when the way is clear
   */
  _junctionBlocked(c, deIn, deOut, eta) {
    const g = this.g;
    const occ = this.occ;
    const node = g.endNode(deIn);
    const sig = this.signals;
    const lights = !!sig && sig.controller(deIn) >= 0;
    const S = occ.s;
    const LEN = occ.len;
    const SP = occ.speed;
    const head = occ._head;
    const nextEnt = occ._next;
    const time = occ.time;
    const myWait = c.wait;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      // inside the junction on a path that crosses mine
      const start = g.laneStart(o);
      for (let ent = head[o]; ent >= 0; ent = nextEnt[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === c.id || S[m] - LEN[m] >= start) continue;
        const from = occ.from[m];
        if (from < 0 || from === deIn || g.endNode(from) !== node) continue;
        if (!g.conflicts(deIn, deOut, from, o)) continue;
        return m;
      }
      // approaching on another leg with the right of way
      const inc = o ^ 1;
      if (inc === deIn || head[inc] < 0) continue;
      if (lights) {
        const st = sig.vehicle(inc);
        if (st === LIGHT.RED || st === LIGHT.RED_AMBER) continue;
      }
      const end = g.laneEnd(inc);
      for (let ent = head[inc]; ent >= 0; ent = nextEnt[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === c.id) continue;
        const dist = end - S[m];
        if (dist < -1) continue;
        const v = SP[m];
        if (dist / Math.max(v, 1.5) > eta + 4) continue;
        const mc = this._byId[m];
        if (mc && mc.id === m) {
          const stops = mc.why >= WHY.LIGHT && mc.why !== WHY.GEO && mc.why !== WHY.PLAYER && (mc.v * mc.v) / 6 < mc.cur.toStop() + 0.5;
          if (mc.why === WHY.JUNCTION && mc.blockedBy === c.id) {
            if (myWait > mc.wait + 0.5 || (Math.abs(myWait - mc.wait) <= 0.5 && c.serial < mc.serial)) continue;
          } else if (mc.why === WHY.JUNCTION && dist < 3 && mc.wait > myWait) {
            // it stands at its line only until the box is clear, and has waited longer: if it has the right of
            // way it goes first (else a stream without priority starves it, every newcomer taking it for parked)
          } else if (stops || (mc.v < 0.3 && mc.why !== WHY.FREE)) continue;
        } else if (v < 0.3) {
          const wait = time - occ.still[m];
          if (dist > 4 && wait > 2) continue;
          if (wait > 3 && (myWait > wait || (myWait > 3 && c.id < m))) continue;
        }
        let to = occ.next[m];
        if (to < 0) to = this._straight(inc);
        if (to < 0 || !g.conflicts(deIn, deOut, inc, to)) continue;
        if (!this._givesWay(deIn, deOut, inc, to, lights)) continue;
        return m;
      }
    }
    return -1;
  }

  /** The exit a vehicle arriving on `inc` takes when it does not say: the straightest one. */
  _straight(inc) {
    const g = this.g;
    const node = g.endNode(inc);
    let best = -1;
    let bestT = Infinity;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      if (o === (inc ^ 1) || !g.deLanes[o]) continue;
      const t = Math.abs(g.turn(inc, o));
      if (t < bestT) {
        bestT = t;
        best = o;
      }
    }
    return best;
  }

  /** Must `in1 -> out1` give way to `in2 -> out2`? (occupancy.js rules: lights or `graph.yields`). */
  _givesWay(in1, out1, in2, out2, lights) {
    const g = this.g;
    if (!lights) return g.yields(in1, out1, in2, out2);
    const t1 = g.turn(in1, out1);
    const t2 = g.turn(in2, out2);
    if (t1 < -0.5 && t2 >= -0.5) return true;
    if (t2 < -0.5 && t1 >= -0.5) return false;
    if (out1 === out2) return Math.abs(t1) > Math.abs(t2) + 0.3 || (Math.abs(Math.abs(t1) - Math.abs(t2)) <= 0.3 && in1 > in2);
    return g.yields(in1, out1, in2, out2);
  }

  /** Another of my cars alongside, from another lane of the same edge, makes the same move into the same lane. */
  _mergeYield(c) {
    const cur = c.cur;
    if (cur.toEnd() > 25) return null;
    for (let i = 0; i < this.cars.length; i++) {
      const o = this.cars[i];
      if (o === c) continue;
      const oc = o.cur;
      if (oc.onConn || oc.de !== cur.de || oc.lane === cur.lane || oc.next !== cur.next || oc.nextLane !== cur.nextLane) continue;
      const ds = oc.s - cur.s;
      if (ds > c.L + 2 || ds < -o.L) continue;
      if (ds > 0.5 || (Math.abs(ds) <= 0.5 && o.serial < c.serial)) return o;
    }
    return null;
  }

  /** Put every car into the spatial hash (once per step, before driving). */
  _hashCars() {
    const head = this._hHead;
    head.fill(-1);
    const cars = this.cars;
    if (this._hNext.length < cars.length) this._hNext = new Int32Array(cars.length * 2);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c._idx = i;
      const b = hashCell(Math.floor(c.x / CELL), Math.floor(c.z / CELL));
      this._hNext[i] = head[b];
      head[b] = i;
    }
  }

  /**
   * The nearest of my cars whose body is in the way of this one's next metres (an oriented-box test), when
   * this one has to give way to it; Infinity when none. Sets `_geoSpeed`.
   */
  _geoLeader(c, v) {
    // the last resort against a lock: after standing this long for a car in the way, drive through it
    if (c.geoWait > (c.seen ? GEO_GIVE_UP_SEEN : GEO_GIVE_UP)) return Infinity;
    const ext = Math.max(1.2, v * 1.1 + 0.6);
    const committed = c.cur.onConn || c.commitDe === c.cur.de;
    const cars = this.cars;
    const ix = Math.floor(c.x / CELL);
    const iz = Math.floor(c.z / CELL);
    let best = Infinity;
    this._geoSpeed = 0;
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let k = this._hHead[hashCell(ix + di, iz + dj)]; k >= 0; k = this._hNext[k]) {
          const o = cars[k];
          if (o === c || o._idx !== k) continue;
          // a car standing at its own stop line waits outside the junction: one already crossing goes on
          // unless the waiting car's nose is really in its way (the graph's stop line a little inside another
          // approach's curve); a lock of the two is broken by `geoWait` below
          if (this.geoSkipWaiting && committed && o.v < 0.5 && !o.cur.onConn && o.cur.toStop() < 2.5 && o.commitDe !== o.cur.de) continue;
          const dx = o.x - c.x;
          const dz = o.z - c.z;
          if (dx * dx + dz * dz > 225 || Math.abs(o.y - c.y) > 2.5) continue;
          const fwd = dx * c.bx + dz * c.bz;
          if (fwd <= 0) continue;
          if (!probeHits(c, ext, o)) continue;
          // both in each other's way (converging): the one whose very next step is free goes first; when
          // that does not decide, the one further behind gives way
          const fwdO = -dx * o.bx - dz * o.bz;
          if (fwdO > 0 && probeHits(o, Math.max(1.2, o.v * 1.1 + 0.6), c)) {
            // what each would hit within the next half second
            const mine = probeHits(c, Math.max(0.4, v * 0.6), o);
            const theirs = probeHits(o, Math.max(0.4, o.v * 0.6), c);
            if (!mine && theirs) continue;
            if (mine && theirs) {
              if (o.serial > c.serial) continue;
            } else if (!mine && !theirs && (fwdO > fwd || (fwdO === fwd && o.serial > c.serial))) continue;
          }
          const along = (o.L / 2) * Math.abs(o.bx * c.bx + o.bz * c.bz) + (o.W / 2) * Math.abs(-o.bz * c.bx + o.bx * c.bz);
          const gap = fwd - c.L / 2 - along;
          if (gap < best) {
            best = gap;
            this._geoId = o.id;
            this._geoSpeed = Math.max(0, o.v * (o.bx * c.bx + o.bz * c.bz));
          }
        }
      }
    }
    return best;
  }

  /** Gap to the player standing in front of the car (Infinity when not in the way). */
  _playerGap(c) {
    if (!this.playerOn) return Infinity;
    const dx = this.px - c.fx;
    const dz = this.pz - c.fz;
    if (dx * dx + dz * dz > 45 * 45) return Infinity;
    if (Math.abs(this.py - c.fy) > 2.2) return Infinity;
    const fwd = dx * c.hx + dz * c.hz;
    const lat = -dx * c.hz + dz * c.hx;
    if (fwd < -0.3 || fwd > 40 || Math.abs(lat) > c.W / 2 + 0.55) return Infinity;
    return Math.max(0, fwd - 0.7);
  }

  _drive(c, dt) {
    const g = this.g;
    const cur = c.cur;
    const occ = this.occ;
    c.age += dt;
    if (c.laneT > 0) c.laneT -= dt;
    if (c.hornT > 0) c.hornT -= dt;
    // the next move
    if (!cur.onConn && cur.next < 0 && !c.leaving && cur.toEnd() < Math.max(LOOK, c.v * 6)) this._choose(c);
    // a car with nowhere to go (it was leaving the area here) that is still in sight looks again
    else if (c.leaving && cur.next < 0 && c.wait > 3 && !(g.nodeFlags[g.endNode(cur.de)] & NODE.BORDER)) {
      c.leaving = false;
      this._choose(c);
    }
    // lanes: to the lane of the move, out of a bus lane
    if (!cur.onConn && cur.shift === 0 && c.laneT <= 0) {
      let want = c.wantLane;
      if (want < 0 && g.busLane(cur.de) && cur.lane === g.deLanes[cur.de] - 1 && c.turnSign <= 0 && g.carLanes(cur.de) > 0) want = g.carLanes(cur.de) - 1;
      if (want >= 0 && want !== cur.lane) {
        const toEnd = cur.toEnd();
        const tl = cur.lane + (want > cur.lane ? 1 : -1);
        if (toEnd > 10 && this._laneFree(c, tl)) {
          cur.changeLane(tl, Math.min(28, Math.max(10, Math.min(toEnd - 4, 6 + c.v * 1.6))));
          this._arrival(c);
          c.laneT = 1.5;
          if (cur.lane === want) c.wantLane = -1;
        } else if (toEnd < 12 && cur.next >= 0) this._rechoose(c);
        else c.laneT = 0.4;
      } else if (want === cur.lane) c.wantLane = -1;
    }
    // acceleration
    const v = c.v;
    const vmax = this._vmax(c);
    const aFree = c.aMax * (1 - Math.pow(Math.min(v / Math.max(vmax, 0.5), 1.5), 4));
    let a = aFree;
    let hard = Infinity;
    const range = Math.max(50, v * 5);
    c.why = WHY.FREE;
    c.blockedBy = -1;
    let why = WHY.FREE;
    let by = -1;
    // the leader in the register, unless it is a car of mine that stands waiting for this one's body to get
    // out of its way (two that merge into one lane at a junction): then this one goes first
    const lo = cur.leader(occ, c.id, range, _lead) ? this._byId[_lead.id] : undefined;
    if (lo !== undefined && !(_lead.gap < 4 && this._waitsForMe(_lead.id, c))) {
      const al = aFree + this._idm(c, v, _lead.gap - 0.5, _lead.speed);
      if (al < a) {
        a = al;
        why = WHY.LEADER;
        by = _lead.id;
      }
      hard = Math.min(hard, _lead.gap - 0.6);
    }
    const dStop = this._stopDistance(c);
    if (dStop < Infinity) {
      const as = aFree + this._idm(c, v, dStop + S0 * 0.75, 0);
      if (as < a) {
        a = as;
        why = c.why;
        by = c.blockedBy;
      }
      hard = Math.min(hard, dStop);
    }
    // slow down for the turn ahead
    if (!cur.onConn && cur.next >= 0 && v > c.vTurn) {
      const d = Math.max(1, cur.toEnd());
      a = Math.min(a, -(v * v - c.vTurn * c.vTurn) / (2 * d));
    }
    // anything of mine in front of the body, whatever lane or edge it is on (merges, crossing curves, edges
    // that run close together): the last guard against overlaps
    const geo = this._geoLeader(c, v);
    if (geo < Infinity) {
      const ag = aFree + this._idm(c, v, geo, this._geoSpeed);
      if (ag < a) {
        a = ag;
        why = WHY.GEO;
        by = this._geoId;
      }
      hard = Math.min(hard, geo - 0.15);
    }
    const pg = this._playerGap(c);
    if (pg < Infinity) {
      const ap = aFree + this._idm(c, v, pg + S0 * 0.5, 0);
      if (ap < a) {
        a = ap;
        why = WHY.PLAYER;
        by = -1;
      }
      hard = Math.min(hard, pg);
      if (v < 0.3) {
        c.playerWait += dt;
        if (c.playerWait > 3 + c.seed * 4 && c.hornT <= 0) {
          c.hornT = 5 + this.rng.next() * 6;
          if (this.horns.length < 8) this.horns.push(c);
        }
      }
      this.stats.blockedByPlayer++;
    } else c.playerWait = 0;
    c.why = why;
    c.blockedBy = by;
    if (why === WHY.GEO && v < 0.3) c.geoWait += dt;
    else if (v > 2 || why !== WHY.GEO) c.geoWait = c.geoWait > (c.seen ? GEO_GIVE_UP_SEEN : GEO_GIVE_UP) ? (v > 2 ? 0 : c.geoWait) : 0;
    if (a < A_MIN) a = A_MIN;
    let v2 = v + a * dt;
    if (v2 < 0) v2 = 0;
    let ds = 0.5 * (v + v2) * dt;
    if (hard < Infinity) {
      const lim = Math.max(0, hard);
      if (ds > lim) {
        if (ds - lim > 0.25 * dt) this.stats.hardStops++;
        ds = lim;
        v2 = Math.min(v2, lim / Math.max(dt, 1e-3));
      }
    }
    c.acc = dt > 0 ? (v2 - v) / dt : 0;
    c.v = v2;
    // the car stands: count the wait, remember a stop sign served
    if (v2 < 2.5) c.stall += dt;
    else c.stall = 0;
    if (v2 < 0.3) {
      c.wait += dt;
      if (!cur.onConn && cur.toStop() < 3) c.stoppedAt = cur.de;
    } else c.wait = 0;
    const prevYaw = c.yaw;
    const prevDe = cur.de;
    const ev = ds > 0 ? cur.advance(ds) : 0;
    if (ev === EV_HELD) c.held += dt;
    // an edge too short to wait on (between two close junctions) is crossed in one go: its end is part of
    // the junction just entered, so only a leader or the room beyond can stop the car there
    if (cur.de !== prevDe && !cur.onConn) {
      if (this._short(cur.de, c.L)) c.commitDe = cur.de;
      if (c.next2 >= 0 && cur.next < 0 && g.endNode(cur.de) === g.startNode(c.next2)) {
        cur.setNext(c.next2);
        this._planLane(c);
      }
      c.next2 = -1;
    }
    cur.report(occ, c.id, c.v);
    if (!cur.onConn && c.commitDe >= 0 && c.commitDe !== cur.de) c.commitDe = -1;
    this._pose(c, ds, dt);
    // steering from the change of heading per metre
    if (ds > 1e-3) {
      let dy = c.yaw - prevYaw;
      if (dy > Math.PI) dy -= 2 * Math.PI;
      else if (dy < -Math.PI) dy += 2 * Math.PI;
      const target = Math.max(-0.6, Math.min(0.6, -Math.atan((c.wb * dy) / ds)));
      c.steer += (target - c.steer) * Math.min(1, dt * 6);
    }
    c.spin = (c.spin + ds / c.rw) % (Math.PI * 2);
    // lights
    let L = this.lowBeams ? L_LOW : 0;
    if (c.acc < -0.8 || c.v < 0.25) L |= L_BRAKE;
    let ind = 0;
    if (cur.shift !== 0) ind = cur.shift < 0 ? 1 : -1;
    else if (c.turnSign !== 0 && (cur.onConn || (cur.next >= 0 && cur.toEnd() < 35))) ind = c.turnSign;
    if (ind > 0) L |= L_RIGHT;
    else if (ind < 0) L |= L_LEFT;
    if (c.look.beacon) L |= L_BEACON;
    if ((c.look.livery === 1 || c.look.livery === 2 || c.look.livery === 3) && c.seed < 0.45) L |= L_TAXI;
    c.lights = L;
    if (!cur.onConn && cur.next < 0 && c.turnSign !== 0 && cur.toEnd() > 40) c.turnSign = 0;
  }

  /** Body pose from the cursor: front bumper on the lane line, rear axle trailing. */
  _pose(c, ds, dt) {
    const cur = c.cur;
    cur.sample(_S);
    c.fx = _S.x;
    c.fy = _S.y;
    c.fz = _S.z;
    let dx = c.fx - c.rx;
    let dz = c.fz - c.rz;
    let d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1e-3) {
      dx = _S.hx;
      dz = _S.hz;
      d = 1;
    }
    const hx = dx / d;
    const hz = dz / d;
    c.rx = c.fx - hx * c.dRA;
    c.rz = c.fz - hz * c.dRA;
    c.hx = _S.hx;
    c.hz = _S.hz;
    const L2 = c.L / 2;
    c.x = c.fx - hx * L2;
    c.z = c.fz - hz * L2;
    const slope = _S.slope || 0;
    c.y = c.fy - slope * L2;
    c.pitch = Math.atan(slope);
    c.yaw = Math.atan2(-hx, -hz);
    c.bx = hx;
    c.bz = hz;
    const e = cur.onConn ? cur.next >> 1 : cur.de >> 1;
    c.tunnel = (this.g.edgeFlags[e] & EDGE.TUNNEL) !== 0;
  }

  /* ----------------------------------------------------------------------------------------------- step */

  /**
   * Advance the simulation.
   * @param {number} dt seconds (clamped to 0.1)
   */
  step(dt) {
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    this.time += dt;
    if (this.g.edgeCount === 0) return;
    this._occBudget = OCC_PER_STEP;
    // the area and the target, a few times a second
    this._clockT -= dt;
    const moved = Math.hypot(this.cx - this._areaX, this.cz - this._areaZ);
    if (moved > 30 || this._areaR !== this.radius || this._clockT <= 0 || this._initial) {
      if (moved > 30 || this._areaR !== this.radius || this._initial) this._refreshArea();
      this._updateTarget();
      this._clockT = 0.5;
    }
    if (this._initial) {
      // a fresh area: drop what is far away and what stands near the player, put the cars of the stretches near
      // the player on their lanes (queues at the red lights), fill the rest at random
      for (let i = this.cars.length - 1; i >= 0; i--) {
        const c = this.cars[i];
        const d = Math.hypot(c.x - this.cx, c.z - this.cz);
        if (d > this.effRadius * 1.2 || d < NEAR_R + 30) this._remove(i);
      }
      this._fillNear(carFactor(this.hour, this.dayOfYear, this.weather) * this.density);
      this._skipNear = true;
      let tries = 0;
      while (this.cars.length < this.target && tries < this.target * 6) {
        tries++;
        this._spawnOne(true);
      }
      this._skipNear = false;
      this._initial = false;
      this._arrive = false;
    }
    this._hashCars();
    for (let i = 0; i < this.cars.length; i++) this._drive(this.cars[i], dt);
    // despawn: far away, leaving the city, stuck; never in sight
    let stuck = 0;
    let maxWait = 0;
    let held = 0;
    const R = this.effRadius;
    const excess = this.cars.length - Math.round(this.target * 1.08 + 2);
    let toDrop = excess > 0 ? Math.min(excess, 2) : 0;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      const d = Math.sqrt((c.x - this.cx) * (c.x - this.cx) + (c.z - this.cz) * (c.z - this.cz));
      if (c.wait > maxWait) maxWait = c.wait;
      if (c.wait > STUCK_S) stuck++;
      if (c.held > 0) held++;
      const seen = this.isVisible ? this.isVisible(c.x, c.y, c.z) : false;
      c.seen = seen && !c.tunnel;
      // out of sight, a car locked against another one is taken away instead of driving through it
      const gone = d > R * 1.25 + 30 || (c.leaving && c.cur.toEnd() < 3) || c.wait > STUCK_S || (c.held > 20 && c.wait > 20) || c.geoWait > GEO_GIVE_UP;
      const drop = !gone && toDrop > 0 && d > R * 0.7;
      if (!gone && !drop) continue;
      // in the view cone it may still go where a house hides it
      if (c.seen && !this._hidden(c.x, c.y, c.z, c.bx, c.bz, c.L)) continue;
      this._remove(i);
      if (drop) toDrop--;
    }
    this.stats.stuck = stuck;
    this.stats.maxWait = maxWait;
    this.stats.held = held;
    // spawn towards the target, a few per frame, out of sight
    let n = Math.min(4, this.target - this.cars.length);
    for (let k = 0; k < n * 3 && n > 0; k++) {
      if (this._spawnOne(false)) n--;
      else this.stats.failedSpawns++;
    }
    // feed the stretches near the player that lack cars (a few a second, up to a little over the target: the
    // excess rule above then takes unseen cars away far from the player)
    // at the cap (`capacity`, the target of a shrunk circle) a fed car takes the place of the farthest unseen one
    this._feedT -= dt;
    const full = this.cars.length >= this.capacity;
    if (this.feed && this._feedT <= 0 && this._defTotal >= 1 && (full || this.cars.length < Math.round(this.target * 1.15) + 3)) {
      this._feedT = 0.12;
      if (this._feed()) {
        this.stats.fed++;
        const c = this.cars[this.cars.length - 1];
        c.fed = true;
        c.fedT = this.time;
        // count it at once, so that the near stretches are not overfed before the next count
        this._netMissing -= 1;
        if (this._netMissing < 1) this._defTotal = 0;
        if (this.cars.length > this.capacity) this._dropFarthest(c);
      }
    }
  }

  /** Take away the unseen car farthest from the player beyond the near stretches (not `keep`). */
  _dropFarthest(keep) {
    let best = -1;
    let bestD = NEAR_R + 40;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c === keep || c.seen) continue;
      const d = Math.hypot(c.x - this.cx, c.z - this.cz);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      this._remove(best);
      this.stats.swapped++;
    } else {
      // nobody to swap with: the fed car goes again
      this._remove(this.cars.indexOf(keep));
    }
  }

  /** Remove everything and free the movers. */
  dispose() {
    this.clear();
  }
}

/**
 * Do two cars' footprints overlap? Oriented rectangles (centre, heading, length, width), shrunk by `margin`.
 * For tests and the debug counters.
 */
export function carsOverlap(a, b, margin = 0.1) {
  const ax = a.bx;
  const az = a.bz;
  const bx = b.bx;
  const bz = b.bz;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const ha = [a.L / 2 - margin, a.W / 2 - margin];
  const hb = [b.L / 2 - margin, b.W / 2 - margin];
  // axes: a forward, a right, b forward, b right
  const axes = [ax, az, -az, ax, bx, bz, -bz, bx];
  for (let k = 0; k < 8; k += 2) {
    const ux = axes[k];
    const uz = axes[k + 1];
    const ra = ha[0] * Math.abs(ax * ux + az * uz) + ha[1] * Math.abs(-az * ux + ax * uz);
    const rb = hb[0] * Math.abs(bx * ux + bz * uz) + hb[1] * Math.abs(-bz * ux + bx * uz);
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}

/**
 * Why a car stands (debugging): the light, the junction, the leader, the player.
 * @param {TrafficSim} sim @param {TrafficCar} c @returns {string}
 */
export function explainCar(sim, c) {
  const g = sim.g;
  const cur = c.cur;
  const parts = [`#${c.serial} de=${cur.de} lane=${cur.lane}/${g.deLanes[cur.de]} s=${cur.s.toFixed(1)} toEnd=${cur.toEnd().toFixed(1)} toStop=${cur.toStop().toFixed(1)} next=${cur.next} nl=${cur.nextLane} conn=${cur.onConn} v=${c.v.toFixed(2)} wait=${c.wait.toFixed(0)} want=${c.wantLane} leaving=${c.leaving} commit=${c.commitDe} held=${c.held.toFixed(0)}`];
  if (sim.signals) parts.push(`light=${sim.signals.vehicle(cur.de)}`);
  if (cur.leader(sim.occ, c.id, 60, _lead)) {
    const o = sim._byId[_lead.id];
    parts.push(`leader=${_lead.id}${o ? '#' + o.serial : ''} kind=${_lead.kind} gap=${_lead.gap.toFixed(1)} lv=${_lead.speed.toFixed(1)}`);
  }
  if (!cur.onConn && cur.next >= 0) {
    const blocked = sim.occ.junctionBlocked(c.id, cur.de, cur.next, 1, _block);
    if (blocked) {
      const o = sim._byId[_block.id];
      parts.push(`junction by ${_block.id}${o ? '#' + o.serial + ' de=' + o.cur.de + ' next=' + o.cur.next + ' wait=' + o.wait.toFixed(0) : ''} reason=${_block.reason}`);
    }
    parts.push(`peds=${sim.occ.pedsCrossing(cur.de, cur.next)}`);
    if (sim.occ.leader(cur.next, cur.nextLane, -1e6, c.id, _info)) parts.push(`room rear=${(_info.gap - 1e6).toFixed(1)} ls=${g.laneStart(cur.next).toFixed(1)} v=${_info.speed.toFixed(1)}`);
    parts.push(`merge=${sim._mergeYield(c)} deg=${g.degree(g.endNode(cur.de))}`);
  }
  return parts.join(' ');
}

/**
 * How deep two cars' footprints overlap: the smallest push, metres, that would separate them (0 when apart).
 */
export function overlapDepth(a, b) {
  const ax = a.bx;
  const az = a.bz;
  const bx = b.bx;
  const bz = b.bz;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  let best = Infinity;
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? ax : k === 1 ? -az : k === 2 ? bx : -bz;
    const uz = k === 0 ? az : k === 1 ? ax : k === 2 ? bz : bx;
    const ra = (a.L / 2) * Math.abs(ax * ux + az * uz) + (a.W / 2) * Math.abs(-az * ux + ax * uz);
    const rb = (b.L / 2) * Math.abs(bx * ux + bz * uz) + (b.W / 2) * Math.abs(-bz * ux + bx * uz);
    const o = ra + rb - Math.abs(dx * ux + dz * uz);
    if (o <= 0) return 0;
    if (o < best) best = o;
  }
  return best;
}
