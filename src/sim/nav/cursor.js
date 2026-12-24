/**
 * `LaneCursor`: a position that drives along the lanes of a `NavGraph` and across junctions on their connection
 * curves, the shared way for cars, buses, trams, carriages and boats to follow the graph. It never jumps: the
 * end of a lane, the connection and the start of the next lane meet exactly, and a lane change is a lateral
 * shift that runs out over a distance.
 *
 * ```js
 * const cur = new LaneCursor(nav.streets).place(de, lane, s);
 * // every frame
 * if (cur.next < 0 && cur.toEnd() < 30) cur.setNext(router.nextRandom(cur.de, rng.next(), area));
 * const ev = cur.advance(speed * dt);          // EV_HELD: it stands at the end of the lane, no way chosen
 * cur.sample(pose);                            // pose.x y z hx hz slope (roadway height, bridges included)
 * cur.report(nav.occupancy, moverId, speed);   // keeps the shared register in step
 * ```
 * `advance(ds)` moves `ds` metres along the lane line itself (`graph.stretch`), so a car on the outer lane of a
 * bend gains no speed. Everything is in place (no allocation after construction). One cursor per vehicle.
 */
import { createConnection } from './graph.js';
import { createWalkStep, wdDe } from './walk.js';
import { CROSS } from './const.js';

/** `advance` results. */
export const EV_NONE = 0;
/** The cursor left the end of its lane and is on the connection across the junction. */
export const EV_JUNCTION = 1;
/** The cursor joined the next edge (`de` is now the former `next`). */
export const EV_JOINED = 2;
/** The cursor reached the end of its lane with no next edge chosen: it waits there (`toEnd() === 0`). */
export const EV_HELD = 3;

export class LaneCursor {
  /** @param {import('./graph.js').NavGraph} graph */
  constructor(graph) {
    this.graph = graph;
    /** Directed edge the cursor is on (the one it leaves while on a connection). */
    this.de = -1;
    /** Lane index on `de`. */
    this.lane = 0;
    /** Metres along `de` (the end of its lane while on a connection). */
    this.s = 0;
    /** Directed edge taken at the end of `de`, -1 while not chosen. */
    this.next = -1;
    /** Lane it arrives in on `next`. */
    this.nextLane = 0;
    /** True while crossing the junction at the end of `de`. */
    this.onConn = false;
    /** Metres travelled along the connection. */
    this.d = 0;
    /** The connection across the junction (valid while `onConn`). */
    this.conn = createConnection();
    /** Extra lateral offset, metres right of the lane centre (a bus pulling in to the kerb). */
    this.offset = 0;
    /** The `offset` it will have on the next edge, reached along the connection (NaN: the one it has). */
    this.offsetTo = NaN;
    /** Remaining lateral shift of a lane change, metres (runs out to 0). */
    this.shift = 0;
    /** Lane the cursor is leaving during a lane change, -1 otherwise. */
    this.fromLane = -1;
    /**
     * Optional `(cursor) => void`, called inside `advance` when the cursor reaches the end of its lane with
     * nothing chosen; it may call `setNext` so that a lane shorter than one frame's travel costs no stop.
     * Set it once per mover (a route follower: `c => c.setNext(path.des[++k])`).
     */
    this.ahead = null;
    this._shiftPerM = 0;
    /** The shift it had when it left the last lane for the connection (`retreat`). */
    this._shift0 = 0;
    /** The edge and the lane before `de`, and the connection from there, for the way back (-1: not known). */
    this._prevDe = -1;
    this._prevLane = 0;
    this._prevLen = 0;
    /** The sideways places the last connection runs between, and the `offset` it was driven onto with. */
    this._off0 = 0;
    this._off1 = 0;
    this._offset0 = 0;
    /** ... and those of the one before it, by which it came onto `de`. */
    this._prevOff0 = 0;
    this._prevOff1 = 0;
    this._prevOffset0 = 0;
  }

  /**
   * Put the cursor on a lane.
   * @param {number} de @param {number} lane
   * @param {number} s metres along `de`; at most `graph.laneEnd(de)` (a larger value is pulled back to it)
   * @returns {LaneCursor} this
   */
  place(de, lane, s) {
    this.de = de;
    this.lane = lane;
    this.s = Math.min(s, this.graph.laneEnd(de));
    this.next = -1;
    this.nextLane = 0;
    this.onConn = false;
    this.d = 0;
    this.shift = 0;
    this.fromLane = -1;
    this._prevDe = -1;
    return this;
  }

  /**
   * Choose the edge to take at the end of `de` (it must leave the node `de` arrives at; -1 clears the choice).
   * Ignored once the cursor is on the connection.
   * @param {number} de @param {number} [lane] arrival lane; default `graph.laneInto`
   * @returns {boolean} false when it is too late to choose
   */
  setNext(de, lane = -1) {
    if (this.onConn) return false;
    this.next = de;
    this.nextLane = de < 0 ? 0 : lane >= 0 ? lane : this.graph.laneInto(this.de, this.lane, de);
    return true;
  }

  /**
   * Move to another lane of the same edge with a smooth lateral shift.
   * @param {number} lane @param {number} [distance] metres over which the shift runs out (default 25)
   */
  changeLane(lane, distance = 25) {
    if (this.onConn || lane === this.lane || lane < 0 || lane >= this.graph.deLanes[this.de]) return;
    const g = this.graph;
    this.shift += g.laneOffset(this.de, this.lane) - g.laneOffset(this.de, lane);
    this.fromLane = this.lane;
    this.lane = lane;
    this._shiftPerM = Math.abs(this.shift) / Math.max(1, distance);
    if (this.next >= 0) this.nextLane = g.laneInto(this.de, lane, this.next);
  }

  /** Metres to the end of the lane (the stop line of an unmarked junction); negative inside the junction. */
  toEnd() {
    return this.onConn ? -this.d : this.graph.laneEnd(this.de) - this.s;
  }

  /** Metres to where a vehicle stops for the end node of `de` (`graph.stopS`); negative inside the junction. */
  toStop() {
    return this.onConn ? -this.d : this.graph.stopS(this.de) - this.s;
  }

  /**
   * Drive `ds` metres on.
   * @param {number} ds metres (>= 0)
   * @returns {number} `EV_*`: the last thing that happened
   */
  advance(ds) {
    const g = this.graph;
    let ev = EV_NONE;
    if (this.shift !== 0) {
      const k = this._shiftPerM * ds;
      this.shift = Math.abs(this.shift) <= k ? 0 : this.shift - Math.sign(this.shift) * k;
      if (this.shift === 0) this.fromLane = -1;
    }
    for (let guard = 0; guard < 8 && ds > 0; guard++) {
      if (this.onConn) {
        const left = this.conn.length - this.d;
        if (ds < left) {
          this.d += ds;
          return ev;
        }
        ds -= left;
        this._prevDe = this.de;
        this._prevLane = this.lane;
        this._prevLen = this.conn.length;
        this._prevOff0 = this._off0;
        this._prevOff1 = this._off1;
        this._prevOffset0 = this._offset0;
        this.de = this.next;
        this.lane = this.nextLane;
        this.s = g.laneStart(this.de);
        this.next = -1;
        this.nextLane = 0;
        this.onConn = false;
        this.d = 0;
        if (this.offsetTo === this.offsetTo) {
          this.offset = this.offsetTo;
          this.offsetTo = NaN;
        }
        ev = EV_JOINED;
        continue;
      }
      const end = g.laneEnd(this.de);
      // travel along the lane line, which is longer than the centre line on the outside of a bend
      if (this.s < end) {
        const off = g.laneOffset(this.de, this.lane) + this.shift + this.offset;
        for (let seg = 0; seg < 64 && ds > 0; seg++) {
          const k = g.stretch(this.de, this.s, off);
          const lim = Math.min(end, Math.max(g.stretchEnd, this.s + 1e-4));
          if (this.s + ds / k < lim) {
            this.s += ds / k;
            return ev;
          }
          ds -= Math.max(0, lim - this.s) * k;
          this.s = Math.max(this.s, lim);
          if (lim >= end) break;
        }
        if (this.s < end) return ev;
      }
      if (this.next < 0 && this.ahead) this.ahead(this);
      if (this.next < 0) return EV_HELD;
      // across the junction, from where the vehicle is (a lane change still running is finished on the curve)
      const off = g.laneOffset(this.de, this.lane) + this.shift + this.offset;
      const to = g.laneOffset(this.next, this.nextLane) + (this.offsetTo === this.offsetTo ? this.offsetTo : this.offset);
      g.connect(this.de, off, this.next, to, this.conn, 1);
      this._off0 = off;
      this._off1 = to;
      this._offset0 = this.offset;
      this._shift0 = this.shift;
      this.shift = 0;
      this.fromLane = -1;
      this.onConn = true;
      this.d = 0;
      ev = EV_JUNCTION;
    }
    return ev;
  }

  /**
   * Where the cursor will be `d` metres on: along its lane, over the connection and into the lane after it.
   * @param {number} d metres (>= 0) @param {import('./graph.js').NavSample} out
   * @param {import('./graph.js').NavConnection} conn scratch for the connection ahead (built here when needed)
   * @returns {boolean} false beyond what is chosen: `out` is then the last pose known
   */
  peek(d, out, conn) {
    const g = this.graph;
    const toNext = this.offsetTo === this.offsetTo ? this.offsetTo : this.offset;
    if (this.onConn) {
      if (this.d + d <= this.conn.length) {
        g.sampleConnection(this.conn, this.d + d, out);
        return true;
      }
      const s = g.laneStart(this.next) + this.d + d - this.conn.length;
      g.sample(this.next, Math.min(s, g.laneEnd(this.next)), g.laneOffset(this.next, this.nextLane) + toNext, out, 1);
      return s <= g.laneEnd(this.next);
    }
    const off = g.laneOffset(this.de, this.lane) + this.shift + this.offset;
    const left = g.laneEnd(this.de) - this.s;
    if (d <= left || this.next < 0) {
      g.sample(this.de, this.s + Math.min(d, left), off, out, 1);
      return d <= left;
    }
    const to = g.laneOffset(this.next, this.nextLane) + toNext;
    g.connect(this.de, off, this.next, to, conn, 1);
    if (d - left <= conn.length) {
      g.sampleConnection(conn, d - left, out);
      return true;
    }
    const s = g.laneStart(this.next) + d - left - conn.length;
    g.sample(this.next, Math.min(s, g.laneEnd(this.next)), to, out, 1);
    return s <= g.laneEnd(this.next);
  }

  /**
   * Metres `retreat` can go back: along the lane, or back over the connection onto the lane before it. The pieces
   * inside a wide junction are a metre or two long: a lane begun a moment ago ends in the connection it was reached by.
   */
  retreatable() {
    const g = this.graph;
    const on = Math.max(0, this.s - g.laneStart(this.de));
    return (this.onConn ? this.d : 0) + on + (this._backOver() ? this._prevLen : 0);
  }

  /** Does the lane still lie where the connection onto it came in (no change of lane since)? */
  _backOver() {
    if (this._prevDe < 0) return false;
    return Math.abs(this.graph.laneOffset(this.de, this.lane) + (this.onConn ? this._shift0 : this.shift) + this.offset - this._prevOff1) < 0.05;
  }

  /**
   * Go `ds` metres back the way it came, not further than `retreatable`. Back on the connection it came by, `de` is
   * the edge before again and `next` the one it was on.
   * @param {number} ds metres (>= 0) @returns {number} metres it went
   */
  retreat(ds) {
    const g = this.graph;
    let left = ds;
    if (this.onConn) {
      if (left < this.d) {
        this.d -= left;
        return ds;
      }
      left -= this.d;
      this.onConn = false;
      this.d = 0;
      this.shift = this._shift0;
    }
    const s = Math.max(g.laneStart(this.de), this.s - left / g.stretch(this.de, Math.max(0, this.s - 1e-3), g.laneOffset(this.de, this.lane) + this.shift + this.offset));
    left -= this.s - s;
    this.s = s;
    if (left > 1e-6 && this._backOver()) {
      this.next = this.de;
      this.nextLane = this.lane;
      this.offsetTo = this.offset;
      this.de = this._prevDe;
      this.lane = this._prevLane;
      this.offset = this._prevOffset0;
      this.s = g.laneEnd(this.de);
      this._prevDe = -1;
      this._off0 = this._prevOff0;
      this._off1 = this._prevOff1;
      this._offset0 = this._prevOffset0;
      g.connect(this.de, this._off0, this.next, this._off1, this.conn, 1);
      this._shift0 = this._off0 - g.laneOffset(this.de, this.lane) - this.offset;
      this.shift = 0;
      this.fromLane = -1;
      this.onConn = true;
      this.d = Math.max(0, this.conn.length - left);
      left = Math.max(0, left - this.conn.length);
    }
    return ds - Math.max(0, left);
  }

  /**
   * Pose of the cursor.
   * @param {import('./graph.js').NavSample} out
   * @param {0|1|2} [mode] heights as in `NavGraph.sample` (default 1, the roadway)
   * @returns {import('./graph.js').NavSample} `out`
   */
  sample(out, mode = 1) {
    const g = this.graph;
    if (this.onConn) return g.sampleConnection(this.conn, this.d, out);
    return g.sample(this.de, this.s, g.laneOffset(this.de, this.lane) + this.shift + this.offset, out, mode);
  }

  /** Directed edge to report to the occupancy register (the outgoing one while crossing a junction). */
  get occDe() {
    return this.onConn ? this.next : this.de;
  }

  /** Lane to report to the occupancy register. */
  get occLane() {
    return this.onConn ? this.nextLane : this.lane;
  }

  /** Front position to report: on a connection, below `laneStart` of the outgoing edge (occupancy.js header). */
  get occS() {
    return this.onConn ? this.graph.laneStart(this.next) - this.conn.length + this.d : this.s;
  }

  /**
   * Report the cursor to an occupancy register (`nav.occupancy`, `nav.tramOccupancy`, ...), with the next edge.
   * @param {import('./occupancy.js').Occupancy} occ @param {number} id mover id @param {number} speed m/s
   * @param {boolean} [allLanes] the mover blocks every lane (a tram, a carriage)
   */
  report(occ, id, speed, allLanes = false) {
    const lane2 = this.fromLane >= 0 && Math.abs(this.shift) > 0.4 ? this.fromLane : -1;
    occ.update(id, this.occDe, allLanes ? -1 : this.occLane, this.occS, speed, lane2);
    if (!this.onConn) occ.setNext(id, this.next);
  }

  /**
   * The leader ahead of this cursor in the register: on its lane, and across the junction on the lane it will
   * arrive in (`occupancy.leaderAhead` with the connection length filled in).
   * @param {import('./occupancy.js').Occupancy} occ @param {number} id @param {number} range metres
   * @param {import('./occupancy.js').LeaderInfo} out
   * @returns {boolean}
   */
  leader(occ, id, range, out) {
    if (this.onConn || this.next < 0) return occ.leaderAhead(id, -1, 0, 0, range, out);
    // Length of the coming connection without building it: the two legs to and from the node, never shorter
    // than the curve, so that everything already on the way into `next` counts as ahead (the safe side).
    const g = this.graph;
    const len = Math.max(1, g.deTrim[this.de] + g.laneStart(this.next));
    return occ.leaderAhead(id, this.next, this.nextLane, len, range, out);
  }
}

const _w0 = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _w1 = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const WLUT = 32;
// parameters of the length table of a step curve, closer together at the ends: a long straight walk across a
// square has short handles, so its parametric speed changes fastest there
const WT = new Float32Array(WLUT + 1);
for (let i = 0; i <= WLUT; i++) WT[i] = (1 - Math.cos((Math.PI * i) / WLUT)) / 2;

/**
 * `WalkCursor`: a pedestrian on the walk lanes of `nav.walk` (walk.js). Along a lane it keeps `lateral` metres
 * to the right of the walking line; at the end of a lane it takes the `WalkStep` to the next one on a short
 * curve that starts a little before the corner (or the kerb) and ends a little after, so that it never jumps
 * sideways, round a corner or across a street.
 *
 * ```js
 * const cur = new WalkCursor(nav.walk).place(wd, s, 0.6);
 * if (cur.next < 0 && cur.toEnd() < 10) cur.setNext(nav.walk.nextRandom(cur.wd, rng.next(), area));
 * // or along a route: cur.setNext(path.des[i + 1], path.via[i + 1])
 * // before a crossing: cur.toEnd() is the distance to the kerb, cur.step.cross / cur.step.key say what it is
 * if (!(cur.step.cross === CROSS.SIGNAL && nav.signals.pedestrian(cur.step.key) !== WALK.GO && cur.toEnd() < 0.5)) cur.advance(v * dt);
 * cur.sample(pose);
 * ```
 * `advance` returns the `EV_*` codes of `LaneCursor`: `EV_JUNCTION` when it steps off the lane (onto the
 * carriageway if `step.cross` is set: call `occupancy.crossEnter(step.key)`), `EV_JOINED` on the next lane
 * (`crossLeave`), `EV_HELD` at the end of a lane with nothing chosen.
 */
/** Length of the derivative of the cubic Bezier `p` (x0 z0 .. x3 z3) at `t`. */
function bezierSpeed(p, t) {
  const u = 1 - t;
  const hx = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
  const hz = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
  return Math.hypot(hx, hz);
}

export class WalkCursor {
  /** @param {import('./walk.js').WalkNet} walk */
  constructor(walk) {
    this.walk = walk;
    /** Directed walk lane. */
    this.wd = -1;
    /** Metres along `wd` (where the curve began while `onStep`). */
    this.s = 0;
    /** Metres to the right of the walking line (keep right: about 0.3 .. half the pavement). */
    this.lateral = 0;
    /** Next lane, -1 while not chosen. */
    this.next = -1;
    /** The step to `next` (valid once `next` is chosen): `cross`, `key`, `width`, `length` ... */
    this.step = createWalkStep();
    /** True while on the curve between two lanes (a corner, or a street being crossed). */
    this.onStep = false;
    /** Metres along that curve. */
    this.d = 0;
    /** Length of the curve. */
    this.length = 0;
    /** Where the curve begins on `wd` and ends on `next`. */
    this.s0 = 0;
    this.s1 = 0;
    /** 1 while the step to `next` is a walk across a square (see `setNext`). */
    this.via = 0;
    /** Optional `(cursor) => void` called at the end of a lane with nothing chosen, as in `LaneCursor`. */
    this.ahead = null;
    this._p = new Float32Array(8);
    this._y = new Float32Array(2);
    this._lut = new Float32Array(WLUT + 1);
    this._i = 0;
  }

  /**
   * @param {number} wd directed walk lane @param {number} s metres along it @param {number} [lateral]
   * @returns {WalkCursor} this
   */
  place(wd, s, lateral = this.lateral) {
    this.wd = wd;
    this.s = s;
    this.lateral = lateral;
    this.next = -1;
    this.via = 0;
    this.onStep = false;
    this.d = 0;
    return this;
  }

  /**
   * Choose the next lane (it must leave the node `wd` ends at); -1 clears. Ignored while on a step.
   * `via` 1 (a route's `path.via[i]`): the next lane starts at another gate of the same square, and the
   * walker crosses the square straight from the end of this lane to the start of that one.
   * @param {number} wd @param {number} [via] @returns {boolean} false when too late, or when the step is not allowed
   */
  setNext(wd, via = 0) {
    if (this.onStep) return false;
    if (wd < 0) {
      this.next = -1;
      return true;
    }
    this.via = via ? 1 : 0;
    if (via) {
      const st = this.step;
      st.wdIn = this.wd;
      st.wdOut = wd;
      st.node = -1;
      st.allowed = true;
      st.cost = 0;
      st.cross = CROSS.NONE;
      st.key = -1;
      st.key2 = -1;
      st.width = 0;
      st.sEnd = this.walk.length(this.wd);
      st.sStart = 0;
    } else {
      this.walk.step(this.wd, wd, this.step);
      if (!this.step.allowed) {
        this.next = -1;
        return false;
      }
    }
    this.next = wd;
    // the curve: from a little before where the lane is left to a little after where the next is joined
    const r = this.step.cross ? 0.8 : 1.5;
    const len = this.walk.length(this.wd);
    this.s0 = Math.max(Math.min(this.s, len), Math.max(0, Math.min(this.step.sEnd - r, len)));
    this.s1 = Math.min(this.walk.length(wd), this.step.sStart + r);
    return true;
  }

  /** Metres until the cursor leaves its lane (the kerb before a crossing); negative while on the step. */
  toEnd() {
    if (this.onStep) return -this.d;
    return (this.next >= 0 ? this.s0 : this.walk.last(this.wd)) - this.s;
  }

  /**
   * Walk `ds` metres on.
   * @param {number} ds @returns {number} `EV_*`
   */
  advance(ds) {
    let ev = EV_NONE;
    for (let guard = 0; guard < 8 && ds > 0; guard++) {
      if (this.onStep) {
        const left = this.length - this.d;
        if (ds < left) {
          this.d += ds;
          return ev;
        }
        ds -= left;
        this.wd = this.next;
        this.s = this.s1;
        this.next = -1;
        this.via = 0;
        this.onStep = false;
        this.d = 0;
        ev = EV_JOINED;
        continue;
      }
      const end = this.next >= 0 ? this.s0 : this.walk.last(this.wd);
      if (this.s < end) {
        const g = this.walk.graph;
        const de = wdDe(this.wd);
        const off = this.walk.offset(this.wd) + this.lateral;
        for (let seg = 0; seg < 64 && ds > 0; seg++) {
          const k = g.stretch(de, this.s, off);
          const lim = Math.min(end, Math.max(g.stretchEnd, this.s + 1e-4));
          if (this.s + ds / k < lim) {
            this.s += ds / k;
            return ev;
          }
          ds -= Math.max(0, lim - this.s) * k;
          this.s = Math.max(this.s, lim);
          if (lim >= end) break;
        }
        if (this.s < end) return ev;
      }
      this.s = Math.max(this.s, end);
      if (this.next < 0 && this.ahead) this.ahead(this);
      if (this.next < 0) return EV_HELD;
      this._build();
      this.onStep = true;
      this.d = 0;
      ev = EV_JUNCTION;
    }
    return ev;
  }

  /**
   * Pose of the walker (pavement heights; on a crossing the line between the two kerb heights).
   * @param {import('./graph.js').NavSample} out
   * @returns {import('./graph.js').NavSample} `out`
   */
  sample(out) {
    if (!this.onStep) return this.walk.sample(this.wd, this.s, this.lateral, out, 2);
    const p = this._p;
    const lut = this._lut;
    const L = this.length;
    let t = 1;
    if (L > 1e-6 && this.d < L) {
      // d only grows on a step: carry on the search from where the last sample stopped
      let i = this._i <= WLUT - 1 && lut[this._i] <= this.d ? this._i : 0;
      while (i < WLUT - 1 && lut[i + 1] < this.d) i++;
      this._i = i;
      const seg = lut[i + 1] - lut[i];
      t = WT[i] + (WT[i + 1] - WT[i]) * (seg > 0 ? (this.d - lut[i]) / seg : 0);
      // one Newton step on the length within the table interval (trapezoid of the parametric speed)
      const v0 = bezierSpeed(p, WT[i]);
      const v1 = bezierSpeed(p, t);
      if (v1 > 1e-6) {
        t -= (lut[i] + ((t - WT[i]) * (v0 + v1)) / 2 - this.d) / v1;
        t = t < WT[i] ? WT[i] : t > WT[i + 1] ? WT[i + 1] : t;
      }
    }
    const u = 1 - t;
    out.x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
    out.z = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
    let hx = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
    let hz = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
    const l = Math.hypot(hx, hz);
    if (l > 1e-6) {
      hx /= l;
      hz /= l;
    } else {
      hx = p[6] - p[0];
      hz = p[7] - p[1];
      const l2 = Math.hypot(hx, hz) || 1;
      hx /= l2;
      hz /= l2;
    }
    out.hx = hx;
    out.hz = hz;
    // heights: round a corner between the two ends; across a street the real surface (kerb, dropped kerb,
    // roadway) under the walker
    const y0 = this._y[0];
    const y1 = this._y[1];
    out.y = this.step.cross || this.via ? this.walk.graph.heights.walk(out.x, out.z, 0) : y0 + (y1 - y0) * t;
    out.slope = 0;
    return out;
  }

  /** The curve between `s0` on the lane and `s1` on the next one. */
  _build() {
    const w = this.walk;
    w.sample(this.wd, this.s0, this.lateral, _w0, 2);
    w.sample(this.next, this.s1, this.lateral, _w1, 2);
    const p = this._p;
    const chord = Math.hypot(_w1.x - _w0.x, _w1.z - _w0.z);
    const k = Math.min(chord / 3, this.step.cross ? 1.0 : 1.2);
    p[0] = _w0.x;
    p[1] = _w0.z;
    p[2] = _w0.x + _w0.hx * k;
    p[3] = _w0.z + _w0.hz * k;
    p[4] = _w1.x - _w1.hx * k;
    p[5] = _w1.z - _w1.hz * k;
    p[6] = _w1.x;
    p[7] = _w1.z;
    this._y[0] = _w0.y;
    this._y[1] = _w1.y;
    const lut = this._lut;
    let px = p[0];
    let pz = p[1];
    let acc = 0;
    lut[0] = 0;
    for (let i = 1; i <= WLUT; i++) {
      const t = WT[i];
      const u = 1 - t;
      const x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
      const z = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
      acc += Math.hypot(x - px, z - pz);
      lut[i] = acc;
      px = x;
      pz = z;
    }
    this.length = acc;
    this._i = 0;
  }
}
