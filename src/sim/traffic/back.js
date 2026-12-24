/**
 * Two drivers whose cars are in each other's way (two turns that cross in a junction, a delivery van in a yard, a
 * car with its nose on the tram rails): one of them backs up a few metres, lets the other one by and goes on. It
 * is the one with free room behind; a bus or a tram never backs up.
 *
 * `TrafficSim._drive` asks `consider(c)` for a car that has stood `BACK_AFTER` seconds before another body and
 * hands a car that backs up (`c.backing`) to `drive(c, dt)`. The car goes back on its own lane line
 * (`LaneCursor.retreat`) with the headings it came with (`c.trail`), so its body covers what it covered before.
 */
import { depthOf, probeHits } from './probe.js';

/** Seconds two cars stand nose to nose before one of them gives in (a look, a gesture). */
export const BACK_AFTER = 3.5;
/** ... into reverse and a look over the shoulder, seconds; then this fast (m/s) by this acceleration. */
const LOOK_T = 0.9;
const BACK_V = 1.3;
const BACK_A = 0.9;
/** It backs up this far at the most, and not for less than this, metres. */
const BACK_MAX = 7;
const BACK_MIN = 0.3;
/** Room it leaves behind it, metres, and the longest it then waits for the other one to pass, seconds. */
const BEHIND = 0.4;
const HOLD_T = 14;
/** Who stands behind one that has to back up makes this much room for him at the most, metres. */
const ASK_MAX = 2.5;
/** The way of the other one looked at: this many metres ahead of its bonnet (a bus or a tram: ...) in steps of so many. */
const WAY = 7;
const WAY_BIG = 12;
/** ... and at most this far of the way of a car that drives past somebody in a bend. */
const WAY_MAX = 18;
const WAY_STEP = 1;
/** Samples of the headings a car came with, this many metres apart. */
export const TRAIL_N = 48;
export const TRAIL_STEP = 0.3;

const IDLE = 0;
const LOOKING = 1;
const BACKING = 2;
const HOLDING = 3;

/** Note the heading of the body after `ds` metres forwards (`c.odo`, `c.trail`). */
export function noteHeading(c, ds) {
  const k0 = Math.floor(c.odo / TRAIL_STEP);
  c.odo += ds;
  const k1 = Math.floor(c.odo / TRAIL_STEP);
  for (let k = Math.max(k0 + 1, k1 - TRAIL_N + 1); k <= k1; k++) {
    const i = (k % TRAIL_N) * 2;
    c.trail[i] = c.bx;
    c.trail[i + 1] = c.bz;
  }
}

/** Forget the way it came: the body stood in this heading for ever (a car just put on its lane). */
export function resetTrail(c) {
  c.odo = TRAIL_N * TRAIL_STEP;
  for (let i = 0; i < TRAIL_N; i++) {
    c.trail[2 * i] = c.bx;
    c.trail[2 * i + 1] = c.bz;
  }
}

export class BackUp {
  /** @param {import('./sim.js').TrafficSim} sim */
  constructor(sim) {
    this.sim = sim;
    this._rear = { x: 0, y: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._at = { x: 0, y: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 };
    this._way = [];
    for (let i = 0; i <= WAY_MAX / WAY_STEP; i++) this._way.push({ x: 0, y: 0, z: 0, bx: 0, bz: -1, L: 0, W: 0 });
    this._wayN = 0;
    /** The car that stands behind the one `_room` was asked about last. */
    this._behind = null;
    this._s = { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
  }

  /**
   * Do the cars wait for each other in a ring that begins and ends with `c` (or for a bus or a tram that stands
   * because of it)? Somebody who waits for a light, a crossing or a queue that moves is no lock.
   */
  locked(c) {
    const by = this.sim._byId;
    let o = c;
    for (let k = 0; k < 8; k++) {
      if (o.geoBig) return this._bigWaits(o.geoBig);
      if (o.blockedBy < 0 || o.v > 0.3) return false;
      const n = by[o.blockedBy];
      if (!n || n.id !== o.blockedBy) return false;
      if (n === c) return true;
      o = n;
    }
    return false;
  }

  /** Does a bus or a tram stand in the street, not at a stop and not at a light? (`TransitSim`: `stall`) */
  _bigWaits(v) {
    return v.v < 0.2 && v.stall > 2;
  }

  /**
   * `c` has stood before another body for a while: does it back up, or make the other one do it?
   * @returns {boolean} true when `c` itself begins to
   */
  consider(c) {
    if (c.backing !== IDLE || c.backN >= 3) return false;
    const other = c.geoBig || this.sim._byId[c.blockedBy];
    if (!other) return false;
    if (!this.locked(c)) {
      // one that waits at its line with its nose in the way of the turn: it makes room, however long its light is
      if (!other.def && other.backing === IDLE && other.backN < 3 && other.v < 0.1 && !other.cur.onConn && other.cur.toStop() < 2.5) {
        const d = this._need(other, c);
        if (d > 0) this._begin(other, c, d);
      }
      return false;
    }
    const mine = this._need(c, other);
    if (!c.geoBig && other.backing === IDLE && other.blockedBy === c.id) {
      // the shorter way back of the two; what one of them cannot do, the other one does
      const theirs = other.backN < 3 ? this._need(other, c) : 0;
      if (theirs > 0 && (mine === 0 || theirs < mine)) {
        this._begin(other, c, theirs);
        return false;
      }
    }
    if (mine === 0) {
      // no room behind either of them: the one behind makes some, when he can (a queue has closed up on them)
      if (this._askBehind(c, other) || (!other.def && this._askBehind(other, c))) return false;
      c.backN += 0.25; // (looks again a few times, then leaves it)
      return false;
    }
    this._begin(c, other, mine);
    return true;
  }

  _begin(c, other, d) {
    c.backing = LOOKING;
    c.backT = LOOK_T;
    c.backLeft = d;
    c.backFor = other.id;
    c.backBig = other.def ? other : null;
    c.backN += 1;
    c.geoWait = 0;
    // the heading it stands in is where the way back begins (the sample after the last one noted is an old one)
    const i = ((Math.floor(c.odo / TRAIL_STEP) + 1) % TRAIL_N) * 2;
    c.trail[i] = c.bx;
    c.trail[i + 1] = c.bz;
    this.sim.stats.backed++;
  }

  /** How many metres `c` has to back up so that `other` can go by; 0 when that is not possible. */
  _need(c, other) {
    const room = Math.min(BACK_MAX, c.cur.retreatable(), this._room(c));
    if (room < BACK_MIN) return 0;
    this._wayOf(other, other.def ? WAY_BIG : WAY);
    const at = this._at;
    at.L = c.L + 0.3;
    at.W = c.W + 0.3;
    for (let d = BACK_MIN; ; d += 0.6) {
      if (d > room) d = room;
      const i = (Math.max(0, Math.floor((c.odo - d) / TRAIL_STEP)) % TRAIL_N) * 2;
      at.bx = c.trail[i];
      at.bz = c.trail[i + 1];
      // (the middle of the body on its way back: near enough along the mean of the two headings)
      const mx = (at.bx + c.bx) / 2;
      const mz = (at.bz + c.bz) / 2;
      at.x = c.x - mx * d;
      at.z = c.z - mz * d;
      let free = true;
      for (let k = 0; k < this._wayN && free; k++) if (probeHits(this._way[k], 0, at)) free = false;
      if (free) return d;
      if (d >= room) return 0;
    }
  }

  /**
   * Can `c` go by `o`, which stands, on its own way round? Its body along the curve it drives, not the straight line
   * ahead of its bonnet: two that turn past each other come close without touching.
   * @param {Object} c @param {Object} o @param {number} [far] metres of the way to look over
   */
  clearWay(c, o, far = 4.5) {
    this._wayOf(c, Math.min(WAY_MAX, Math.max(4.5, far)));
    for (let k = 1; k < this._wayN; k++) if (probeHits(this._way[k], 0, o)) return false;
    return true;
  }

  /** The bodies of a car, a bus or a tram along the next metres of its way (`_way`). */
  _wayOf(o, far = WAY) {
    const cur = o.cur;
    const g = this.sim.g;
    const s = this._s;
    let n = 0;
    if (o.def) {
      // along the rails, or the lane of the bus, bends and all
      for (let d = 0; d <= far; d += WAY_STEP) {
        const b = this._way[n];
        if (!this.sim.transit.bodyAt(o, d, o.def.sections[0].L, b)) break;
        b.W = o.def.hw * 2 + 0.1;
        n++;
      }
      this._wayN = n;
      return;
    }
    const ra = o.dRA;
    let x = o.fx;
    let z = o.fz;
    let hx = o.bx;
    let hz = o.bz;
    for (let d = 0; d <= far; d += WAY_STEP) {
      if (d > 0) {
        let on = false;
        if (cur.onConn && cur.d + d < cur.conn.length) {
          g.sampleConnection(cur.conn, cur.d + d, s);
          on = true;
        } else if (!cur.onConn && cur.s + d < g.laneEnd(cur.de)) {
          g.sample(cur.de, cur.s + d, g.laneOffset(cur.de, cur.lane) + cur.offset, s, 0);
          on = true;
        }
        if (on) {
          // the body follows its nose
          const dx = s.x - (x - hx * ra);
          const dz = s.z - (z - hz * ra);
          const l = Math.hypot(dx, dz) || 1;
          hx = dx / l;
          hz = dz / l;
          x = s.x;
          z = s.z;
        } else {
          x += hx * WAY_STEP;
          z += hz * WAY_STEP;
        }
      }
      this._put(n++, x, z, hx, hz, o.L / 2, o.W);
    }
    this._wayN = n;
  }

  _put(k, x, z, hx, hz, half, wide) {
    const b = this._way[k];
    b.bx = hx;
    b.bz = hz;
    b.L = half * 2;
    b.W = wide + 0.1;
    b.x = x - hx * half;
    b.z = z - hz * half;
  }

  /** The car that stands close behind `c` backs up a little, so that `c` can. @returns {boolean} */
  _askBehind(c, other) {
    if (c.cur.retreatable() < BACK_MIN) return false;
    this._room(c);
    const o = this._behind;
    if (!o || o.v > 0.1 || o.backing !== IDLE || o.backN >= 3 || o === other || !o.cur) return false;
    const room = Math.min(ASK_MAX, o.cur.retreatable(), this._room(o));
    if (room < BACK_MIN) return false;
    this._begin(o, c, room);
    o.backN = Math.max(o.backN, 2);
    return true;
  }

  /** Free metres behind `c`: other cars, buses, people on the road, the player. (`_behind`: the car that ends them.) */
  _room(c) {
    const sim = this.sim;
    const r = this._rear;
    r.x = c.x;
    r.z = c.z;
    r.bx = -c.bx;
    r.bz = -c.bz;
    r.L = c.L;
    r.W = c.W;
    let best = BACK_MAX;
    const see = (o) => {
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      if (dx * dx + dz * dz > 400) return;
      const back = -(dx * c.bx + dz * c.bz);
      if (back <= 0 || !probeHits(r, BACK_MAX + BEHIND, o)) return;
      // (its flank against mine: going back takes them apart)
      if (probeHits(r, 0, o) && depthOf(r, 0.5, o) < depthOf(r, 0, o)) return;
      const cos = o.bx * c.bx + o.bz * c.bz;
      const along = (o.L / 2) * Math.abs(cos) + (o.W / 2) * Math.abs(-o.bz * c.bx + o.bx * c.bz);
      // (one that comes up from behind needs room to stop)
      const free = back - c.L / 2 - along - BEHIND - (o.v > 1 && cos > 0.3 ? o.v * 1.2 : 0);
      if (free < best) {
        best = free;
        this._behind = o;
      }
    };
    this._behind = null;
    for (let i = 0; i < sim.cars.length; i++) if (sim.cars[i] !== c && Math.abs(sim.cars[i].y - c.y) < 2.5) see(sim.cars[i]);
    for (let i = 0; i < sim._bigN; i++) if (Math.abs(sim._big[i].y - c.y) < 4.5) see(sim._big[i]);
    const half = c.W / 2 + 0.5;
    const person = (x, z) => {
      const dx = x - c.x;
      const dz = z - c.z;
      const back = -(dx * c.bx + dz * c.bz) - c.L / 2;
      if (back < -0.5 || back > BACK_MAX + 1) return;
      if (Math.abs(dz * c.bx - dx * c.bz) < half) best = Math.min(best, back - 1);
    };
    for (let i = 0; i < sim._wn; i++) person(sim._wx[i], sim._wz[i]);
    if (sim.playerOn) person(sim.px, sim.pz);
    return best;
  }

  /** Has the one it made way for gone by (or gone altogether)? */
  _passed(c) {
    const o = c.backBig || this.sim._byId[c.backFor];
    if (!o || (!c.backBig && o.id !== c.backFor) || (c.backBig && !this.sim.transit)) return true;
    // (a long one is by when the last part of it is: its tail swings out of the bend)
    const last = c.backBig ? o.def.sections.length - 1 : 0;
    const x = c.backBig ? o.pose.sx[last] : o.x;
    const z = c.backBig ? o.pose.sz[last] : o.z;
    // behind the middle of this car, or a good way off
    const dx = x - c.x;
    const dz = z - c.z;
    const far = c.L / 2 + (c.backBig ? o.def.sections[last].L / 2 : o.L / 2) + 5;
    return dx * dx + dz * dz > far * far || dx * c.bx + dz * c.bz < -c.L / 2;
  }

  /**
   * One step of a car that backs up: into reverse, back, then stand until the other one is by.
   * @returns {number} metres it went back this step
   */
  drive(c, dt) {
    c.backT -= dt;
    if (c.backing === LOOKING) {
      c.v = 0;
      if (c.backT <= 0) c.backing = BACKING;
      return 0;
    }
    if (c.backing === BACKING) {
      // (somebody has come up behind it, or walks there now: no further)
      const room = Math.min(c.backLeft, this._room(c), c.cur.retreatable());
      if (room < 0.03) {
        c.v = 0;
        c.backing = HOLDING;
        c.backT = HOLD_T;
        return 0;
      }
      c.v = Math.min(BACK_V, c.v + BACK_A * dt, Math.sqrt(2 * BACK_A * room) + 0.05);
      const ds = Math.min(room, c.v * dt);
      c.backLeft -= ds;
      return ds;
    }
    c.v = 0;
    if (c.backT <= 0 || this._passed(c)) {
      c.backing = IDLE;
      c.geoWait = 0;
    }
    return 0;
  }
}

/** Is `c` holding for mover `id` (it has backed up to let it by)? */
export function holdsFor(c, id) {
  return c.backing !== IDLE && c.backFor === id;
}
