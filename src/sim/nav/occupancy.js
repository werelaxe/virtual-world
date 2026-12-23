/**
 * `Occupancy`: the shared register of everything that moves on a graph, so that cars, buses, trams and
 * carriages see each other whichever system owns them, plus the pedestrians who are on a carriageway.
 *
 * A mover says where its FRONT is: `update(id, de, lane, s, speed)` with `s` in metres along the directed edge
 * `de` (graph.js). Its body covers `s - length .. s`.
 *
 * ```js
 * const occ = ctx.world.nav.occupancy;            // of the street graph (trams: nav.tramOccupancy)
 * const id = occ.add(MOVER.CAR, 4.4);
 * occ.update(id, de, lane, s, speed);             // every frame; also when it moves on to the next edge
 * occ.setNext(id, nextDe);                        // where it will go at the next junction (when known)
 * if (occ.leaderAhead(id, nextDe, nextLane, conn.length, 60, lead)) brakeFor(lead.gap, lead.speed);
 * if (occ.junctionBlocked(id, de, nextDe, eta, block)) stopAt(graph.laneEnd(de));
 * occ.remove(id);
 * ```
 *
 * ## Crossing a junction
 *
 * While a mover is on the connection between two edges it registers on the OUTGOING edge with
 * `s = graph.laneStart(deOut) - conn.length + distanceTravelledOnTheConnection`: a value below `laneStart`,
 * possibly negative. Make the switch in the frame in which the front passes `laneEnd(deIn)`. The register
 * keeps a *tail* on the edge it came from until the rear has left it, so followers on the old edge still see
 * it (the tail is placed as if the last reported `s` on the old edge and the first one on the new edge were
 * the same point, so it lags by at most one frame of travel: the safe side). Movers that merge into the same lane from different approaches order
 * themselves by this `s`.
 *
 * Per-edge lists are intrusive linked lists in typed arrays, updated in place. Nothing is allocated after the
 * arrays have grown to the peak number of movers.
 */
import { LIGHT, DE, NODE } from './const.js';

/**
 * @typedef {Object} LeaderInfo result of `leader` / `leaderAhead`; create with `createLeaderInfo()`
 * @property {number} id mover id of the leader (-1 none)
 * @property {number} gap metres from the asking front to the leader's rear (negative = overlapping)
 * @property {number} speed m/s of the leader
 * @property {number} s front of the leader on its edge
 * @property {number} kind `MOVER.*` of the leader
 */

/** @returns {LeaderInfo} */
export function createLeaderInfo() {
  return { id: -1, gap: Infinity, speed: 0, s: 0, kind: 0 };
}

/**
 * @typedef {Object} BlockInfo result of `junctionBlocked`; create with `createBlockInfo()`
 * @property {number} id mover that has to pass first (-1 none)
 * @property {number} reason 1 = it is inside the junction on a path that crosses mine, 2 = it approaches with
 *   the right of way
 */

/** @returns {BlockInfo} */
export function createBlockInfo() {
  return { id: -1, reason: 0 };
}

/** Fastest vehicle a walker at the kerb reckons with when looking up the street, m/s. */
const LOOK_V = 17;

export class Occupancy {
  /**
   * @param {import('./graph.js').NavGraph} graph
   * @param {import('./signals.js').Signals|null} [signals] lights of this graph (streets only)
   * @param {number} [capacity] initial number of movers
   */
  constructor(graph, signals = null, capacity = 256) {
    this.graph = graph;
    this.signals = signals;
    /** Simulation seconds; the nav system advances it every frame (used to tell who has waited longest). */
    this.time = 0;
    /** Movers registered. */
    this.count = 0;
    this._cap = 0;
    this._free = [];
    this._hi = 0;
    this._head = new Int32Array(graph.edgeCount * 2).fill(-1);
    this._cross = new Uint8Array(graph.edgeCount * 2);
    this._wait = new Uint8Array(graph.edgeCount * 2);
    /** Per node: 0 unknown, 1 no footway joins the street there, 2 one does (`footNode`). */
    this._foot = new Uint8Array(graph.nodeCount);
    /** Per node: 1 when standing in it is in someone's way (`boxNode`), 0 not, -1 not worked out yet. */
    this._box = new Int8Array(graph.nodeCount).fill(-1);
    /** Per directed edge: the edge straight on from its end + 2 (0 unknown, 1 none). */
    this._str = new Int32Array(graph.edgeCount * 2);
    /**
     * The systems that know where the bodies of their vehicles are (traffic, transit) add a test here:
     * `(x0, z0, x1, z1, key, key2) => boolean`, see `bodyNear`.
     * @type {Array<(x0: number, z0: number, x1: number, z1: number, key: number, key2: number) => boolean>}
     */
    this.bodyTests = [];
    this._grow(capacity);
  }

  /**
   * The last look of somebody about to step off the kerb at (x0, z0) towards (x1, z1): is the body of a vehicle
   * on the first metres of that way, or will a moving one be there within the next second or two? The register
   * knows lanes and junctions, not shapes: where a junction is drawn as several nodes a crossing can lie in
   * the curve of a turn that belongs to another node, and `crossingClear` does not see the car on it. `key`
   * and `key2` are the crossing keys of the step (-1 none): a driver who stands at the line of that very
   * crossing for the people at its kerb is no obstacle to them. False when no system has added a test.
   */
  bodyNear(x0, z0, x1, z1, key = -1, key2 = -1) {
    const t = this.bodyTests;
    for (let i = 0; i < t.length; i++) if (t[i](x0, z0, x1, z1, key, key2)) return true;
    return false;
  }

  /* --------------------------------------------------------------------------------------------- movers */

  /**
   * Register a mover. It is not on any edge until the first `update`.
   * @param {number} kind `MOVER.*` (const.js)
   * @param {number} length metres, bumper to bumper
   * @param {number} [width] metres
   * @returns {number} mover id (reused after `remove`)
   */
  add(kind, length, width = 1.8) {
    let id;
    if (this._free.length) id = this._free.pop();
    else {
      if (this._hi >= this._cap) this._grow(this._cap * 2);
      id = this._hi++;
    }
    this.alive[id] = 1;
    this.kind[id] = kind;
    this.len[id] = length;
    this.wid[id] = width;
    this.de[id] = -1;
    this.lane[id] = 0;
    this.lane2[id] = -1;
    this.s[id] = 0;
    this.speed[id] = 0;
    this.halt[id] = 0;
    this.entry[id] = -1;
    this.next[id] = -1;
    this.from[id] = -1;
    this.tailDe[id] = -1;
    this.tailOff[id] = 0;
    this.still[id] = this.time;
    this.count++;
    return id;
  }

  /** Take a mover out of the register for good. */
  remove(id) {
    if (!(id >= 0 && id < this._hi) || !this.alive[id]) return;
    this.leave(id);
    this.alive[id] = 0;
    this._free.push(id);
    this.count--;
  }

  /** Take a mover off the graph but keep its id (it left the roadway for a while). */
  leave(id) {
    if (this.de[id] >= 0) this._unlink(id * 2, this.de[id]);
    if (this.tailDe[id] >= 0) this._unlink(id * 2 + 1, this.tailDe[id]);
    this.de[id] = -1;
    this.tailDe[id] = -1;
    this.from[id] = -1;
    this.next[id] = -1;
  }

  /**
   * Report where a mover is. Call every frame; pass a new `de` when it moves on to the next edge (at the start
   * of the connection: see the header).
   * @param {number} id
   * @param {number} de directed edge
   * @param {number} lane lane index; -1 = it blocks every lane of the edge (a tram in the roadway, a carriage)
   * @param {number} s front of the mover, metres along `de`
   * @param {number} speed m/s
   * @param {number} [lane2] second lane it occupies while it changes lanes (-1 none)
   */
  update(id, de, lane, s, speed, lane2 = -1) {
    const old = this.de[id];
    if (old !== de) {
      // the stop line it last came over (forgotten once it is out of that junction)
      const sig = this.signals;
      if (sig && old >= 0 && sig.controls(old)) this.entry[id] = old;
      else if (!sig || !sig.inner(de)) this.entry[id] = -1;
      if (this.tailDe[id] >= 0) {
        this._unlink(id * 2 + 1, this.tailDe[id]);
        this.tailDe[id] = -1;
      }
      if (old >= 0) {
        this._unlink(id * 2, old);
        const g = this.graph;
        if (g.endNode(old) === g.startNode(de)) {
          // keep the rear visible on the edge it is leaving
          this.tailDe[id] = old;
          this.tailLane[id] = this.lane[id];
          this.tailOff[id] = this.s[id] - s;
          this._link(id * 2 + 1, old);
          this.from[id] = old;
        } else this.from[id] = -1;
        if (this.next[id] === de) this.next[id] = -1;
      }
      this._link(id * 2, de);
      this.de[id] = de;
    }
    this.lane[id] = lane;
    this.lane2[id] = lane2;
    this.s[id] = s;
    this.speed[id] = speed;
    if (speed > 0.3) this.still[id] = this.time;
    const tail = this.tailDe[id];
    if (tail >= 0 && s + this.tailOff[id] - this.len[id] > this.graph.edgeLen[tail >> 1] + 1) {
      this._unlink(id * 2 + 1, tail);
      this.tailDe[id] = -1;
    }
  }

  /**
   * Report a mover that does not follow the graph itself (a tram on its own graph, a carriage, the player):
   * it is put on the nearest lane of matching direction, or taken off the graph when no lane is near.
   * @param {number} id @param {number} x world @param {number} z world
   * @param {number} hx heading (0, 0 when unknown) @param {number} hz
   * @param {number} speed m/s
   * @param {boolean} [allLanes] true: it blocks every lane of the edge
   * @param {number} [maxDist] metres from the centre of a lane, default 2.5
   * @returns {number} the directed edge it was put on, -1 when off the graph
   */
  updateAt(id, x, z, hx, hz, speed, allLanes = false, maxDist = 2.5) {
    const hit = this._laneHit;
    const de = this.graph.locate(x, z, hx, hz, maxDist, hit);
    if (de < 0) {
      this.leave(id);
      return -1;
    }
    this.update(id, de, allLanes ? -1 : hit.lane, hit.s, speed);
    return de;
  }

  /** Tell the others where the mover goes at the end of its edge (-1 = unknown: assumed to go straight on). */
  setNext(id, de) {
    this.next[id] = de;
  }

  /** Seconds the mover has been standing still. */
  stillFor(id) {
    return this.time - this.still[id];
  }

  /* -------------------------------------------------------------------------------------------- queries */

  /**
   * The nearest mover ahead of position `s` on a directed edge.
   * @param {number} de
   * @param {number} lane only movers in this lane (and those that block every lane); -1 = any lane
   * @param {number} s metres along `de`; movers whose front is beyond it count
   * @param {number} self mover id to ignore (-1 none)
   * @param {LeaderInfo} out
   * @returns {boolean} true when there is one
   */
  leader(de, lane, s, self, out) {
    let best = Infinity;
    let bestId = -1;
    let bestS = 0;
    const next = this._next;
    for (let ent = this._head[de]; ent >= 0; ent = next[ent]) {
      const o = ent >> 1;
      if (o === self) continue;
      let so = this.s[o];
      if (ent & 1) {
        so += this.tailOff[o];
        const l = this.tailLane[o];
        if (lane >= 0 && l >= 0 && l !== lane) continue;
      } else {
        const l = this.lane[o];
        if (lane >= 0 && l >= 0 && l !== lane && this.lane2[o] !== lane) continue;
      }
      if (so < s || (so === s && o > self)) continue;
      const gap = so - this.len[o] - s;
      if (gap < best) {
        best = gap;
        bestId = o;
        bestS = so;
      }
    }
    out.id = bestId;
    if (bestId < 0) {
      out.gap = Infinity;
      out.speed = 0;
      out.kind = 0;
      return false;
    }
    out.gap = best;
    out.s = bestS;
    out.speed = this.speed[bestId];
    out.kind = this.kind[bestId];
    return true;
  }

  /**
   * The mover ahead of a registered mover: on its own edge and lane, and beyond the end of the edge on the
   * connection and the edge it takes next.
   * @param {number} id the asking mover (uses its registered edge, lane and position)
   * @param {number} nextDe the edge it takes at the next junction (-1 = only look at the current edge)
   * @param {number} nextLane lane it will arrive in
   * @param {number} connLength length of its connection to `nextDe` (`NavConnection.length`)
   * @param {number} range metres to look ahead
   * @param {LeaderInfo} out
   * @returns {boolean} true when a leader is within `range`
   */
  leaderAhead(id, nextDe, nextLane, connLength, range, out) {
    const de = this.de[id];
    if (de < 0) {
      out.id = -1;
      out.gap = Infinity;
      return false;
    }
    const s = this.s[id];
    if (this.leader(de, this.lane[id], s, id, out)) return out.gap <= range;
    if (nextDe < 0) return false;
    const g = this.graph;
    const rest = Math.max(0, g.laneEnd(de) - s);
    if (rest > range) return false;
    const s0 = g.laneStart(nextDe) - connLength;
    if (!this.leader(nextDe, nextLane, s0 - 0.01, id, out)) return false;
    out.gap += rest;
    return out.gap <= range;
  }

  /**
   * Is mover `id`, on the link `de` inside a junction drawn as several nodes, clearing it: has the light it came
   * in by changed since? Whoever comes in on a new green lets it get out first.
   */
  clearing(id, de) {
    const sig = this.signals;
    if (!sig || id < 0 || !sig.inner(de)) return false;
    const e = this.entry[id];
    if (e < 0) return false;
    const st = sig.vehicle(e);
    return st !== LIGHT.GREEN && st !== LIGHT.NONE;
  }

  /**
   * May a mover enter the junction at the end of `deIn` to leave it on `deOut`? False (not blocked) when
   * nobody on a crossing or merging path is inside the junction and nobody with the right of way arrives
   * within the next seconds. At lights, approaches that have red are ignored and a left turn gives way to
   * oncoming traffic; without lights the rules of `graph.yields` apply; who is still inside a junction whose
   * lights have changed clears it first (`clearing`). Two movers that wait for each other
   * are untangled by letting the one that has stood longer go.
   *
   * It does not look at the lights for `deIn` itself (ask `signals.vehicle(deIn)`), at pedestrians
   * (`pedsCrossing`) or at whether there is room on `deOut` (`leader`).
   * @param {number} self asking mover id (-1 when not registered)
   * @param {number} deIn @param {number} deOut
   * @param {number} eta seconds until the asking mover would enter the junction
   * @param {BlockInfo} [out]
   * @returns {boolean}
   */
  junctionBlocked(self, deIn, deOut, eta, out) {
    const g = this.graph;
    const node = g.endNode(deIn);
    const a0 = g.nodeAdj0[node];
    const a1 = g.nodeAdj0[node + 1];
    const next = this._next;
    const sig = this.signals;
    const lights = !!sig && sig.data.deCtl[deIn] >= 0;
    const myWait = self >= 0 ? this.time - this.still[self] : 0;
    if (out) {
      out.id = -1;
      out.reason = 0;
    }
    for (let p = a0; p < a1; p++) {
      // 1. inside the junction: fronts on an edge that leaves the node, bodies not yet clear of it
      const o = g.adj[p];
      const start = g.laneStart(o);
      for (let ent = this._head[o]; ent >= 0; ent = next[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === self || this.s[m] - this.len[m] >= start) continue;
        const from = this.from[m];
        if (from < 0 || from === deIn || g.endNode(from) !== node) continue;
        if (!g.conflicts(deIn, deOut, from, o)) continue;
        if (out) {
          out.id = m;
          out.reason = 1;
        }
        return true;
      }
      // 2. approaching on another leg
      const inc = o ^ 1;
      if (inc === deIn || this._head[inc] < 0) continue;
      if (lights) {
        const st = sig.vehicle(inc);
        if (st === LIGHT.RED || st === LIGHT.RED_AMBER) continue;
      }
      const end = g.laneEnd(inc);
      for (let ent = this._head[inc]; ent >= 0; ent = next[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        if (m === self) continue;
        const dist = end - this.s[m];
        if (dist < -1) continue;
        const v = this.speed[m];
        if (dist / Math.max(v, 1.5) > eta + 4) continue; // I am through before it gets here
        const out1 = this.clearing(m, inc);
        const out0 = self >= 0 && this.clearing(self, deIn);
        if (out1 && !out0) {
          const to1 = this.next[m] >= 0 ? this.next[m] : this._straight(inc);
          if (to1 >= 0 && g.conflicts(deIn, deOut, inc, to1)) {
            if (out) {
              out.id = m;
              out.reason = 2;
            }
            return true;
          }
          continue;
        }
        if (out0 && !out1 && v < 2) continue;
        if (v < 0.3) {
          const wait = this.time - this.still[m];
          if (dist > 4 && wait > 2) continue; // standing in a queue, not at the line
          if (wait > 3 && (myWait > wait || (myWait > 3 && self < m))) continue; // I have waited longer
        }
        let to = this.next[m];
        if (to < 0) to = this._straight(inc);
        if (to < 0 || !g.conflicts(deIn, deOut, inc, to)) continue;
        if (!this._givesWay(deIn, deOut, inc, to, lights)) continue;
        if (out) {
          out.id = m;
          out.reason = 2;
        }
        return true;
      }
    }
    return false;
  }

  /* ------------------------------------------------------------------------------------------ crossings */

  /**
   * A pedestrian steps onto the carriageway. `key` is `WalkStep.key`: the directed street edge that arrives
   * at the node along the carriageway being crossed. Pair every call with `crossLeave`.
   */
  crossEnter(key) {
    if (key >= 0 && this._cross[key] < 255) this._cross[key]++;
  }

  /** The pedestrian has reached the other kerb. */
  crossLeave(key) {
    if (key >= 0 && this._cross[key] > 0) this._cross[key]--;
  }

  /**
   * A pedestrian starts (+1) or stops (-1) waiting at the kerb to cross. Drivers stop for waiting people at
   * zebras (life.md 3.4: 85 % of them).
   */
  crossWait(key, delta) {
    if (key < 0) return;
    const v = this._wait[key] + delta;
    this._wait[key] = v < 0 ? 0 : v > 255 ? 255 : v;
  }

  /**
   * Pedestrians on the carriageway in the way of a vehicle that arrives on `deIn` and leaves on `deOut`:
   * those crossing at the end of `deIn` plus those crossing at the start of `deOut`.
   * @param {number} deIn @param {number} [deOut] -1 when unknown
   */
  pedsCrossing(deIn, deOut = -1) {
    return this._cross[deIn] + (deOut >= 0 ? this._cross[deOut ^ 1] : 0);
  }

  /**
   * Is standing in `node` in someone's way: at least two ways in and two ways out (streams that cross), or a
   * pedestrian crossing? Cached per node.
   */
  boxNode(node) {
    let v = this._box[node];
    if (v < 0) {
      const g = this.graph;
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

  /**
   * Is this node a crossing in itself: one mapped on the node, or a footway (an edge nobody drives on) that
   * joins the street there? People then cross over the node, in the way of every vehicle that passes it,
   * whichever leg the crossing is counted on.
   */
  footNode(node) {
    let f = this._foot[node];
    if (f === 0) {
      const g = this.graph;
      f = g.nodeFlags[node] & NODE.CROSSING ? 2 : 1;
      for (let p = g.nodeAdj0[node]; f === 1 && p < g.nodeAdj0[node + 1]; p++) {
        const e = g.adj[p] >> 1;
        if (!((g.deFlags[2 * e] | g.deFlags[2 * e + 1]) & DE.DRIVE)) {
          f = 2;
          break;
        }
      }
      this._foot[node] = f;
    }
    return f === 2;
  }

  /**
   * Pedestrians on the carriageway at a node, whichever leg they cross (see `footNode`).
   */
  pedsAt(node) {
    const g = this.graph;
    let n = 0;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) n += this._cross[g.adj[p] ^ 1];
    return n;
  }

  /** Pedestrians waiting at the kerb of the crossings `pedsCrossing` looks at. */
  pedsWaiting(deIn, deOut = -1) {
    return this._wait[deIn] + (deOut >= 0 ? this._wait[deOut ^ 1] : 0);
  }

  /**
   * For a pedestrian at the kerb: is no vehicle about to drive over the crossing `key` within `horizon`
   * seconds? Looks at vehicles arriving along the carriageway, vehicles turning into it at the node and
   * vehicles still rolling or standing over the crossing. Vehicles standing still before it do not count: they
   * wait.
   * @param {number} key @param {number} horizon seconds
   */
  crossingClear(key, horizon) {
    const g = this.graph;
    const next = this._next;
    const node = g.endNode(key);
    const away = key ^ 1;
    // arriving along the carriageway
    let end = g.laneEnd(key);
    for (let ent = this._head[key]; ent >= 0; ent = next[ent]) {
      // (a vehicle that has driven on but whose tail is still here stands or rolls over the crossing)
      if (ent & 1) return false;
      const m = ent >> 1;
      const v = this.speed[m];
      const dist = end - this.s[m];
      if (v < 0.3 && dist > -1) continue;
      if (dist > -6 && dist / Math.max(v, 0.5) < horizon) return false;
    }
    // and further back while the way here is short (a street cut into pieces of 12 m by its yard entries: a
    // car at 40 km/h is three of them away when the walker looks)
    if (this._comingInto(key, g.edgeLen[key >> 1], horizon, 0)) return false;
    // a crossing that runs over the node itself: whatever passes the node
    if (this.footNode(node)) {
      for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
        const out = g.adj[p];
        const inc = out ^ 1;
        if (inc !== key) {
          const e2 = g.laneEnd(inc);
          for (let ent = this._head[inc]; ent >= 0; ent = next[ent]) {
            if (ent & 1) return false;
            const m = ent >> 1;
            const v = this.speed[m];
            const dist = e2 - this.s[m];
            if (v < 0.3 && dist > -1) continue;
            if (dist > -14 && dist / Math.max(v, 0.5) < horizon) return false;
          }
        }
        if (out !== away) {
          const s0 = g.laneStart(out) - 0.5;
          for (let ent = this._head[out]; ent >= 0; ent = next[ent]) {
            const m = ent >> 1;
            // (a tail: the front is on the edge beyond already, the rear still here)
            if ((ent & 1 ? this.s[m] + this.tailOff[m] : this.s[m]) - this.len[m] < s0) return false;
          }
        }
      }
    }
    // leaving the node over the crossing
    const start = g.laneStart(away);
    for (let ent = this._head[away]; ent >= 0; ent = next[ent]) {
      const m = ent >> 1;
      const rear = (ent & 1 ? this.s[m] + this.tailOff[m] : this.s[m]) - this.len[m];
      // (rolling away over it, or standing with the tail still on it: nobody walks through a car)
      if (rear < start - 0.5 || (this.speed[m] >= 0.3 && rear < start + 4)) return false;
    }
    // about to turn into it from the other legs
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const inc = g.adj[p] ^ 1;
      if (inc === key) continue;
      end = g.laneEnd(inc);
      for (let ent = this._head[inc]; ent >= 0; ent = next[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        const v = this.speed[m];
        if (v < 0.3) continue;
        let to = this.next[m];
        if (to < 0) to = this._straight(inc);
        if (to === away && (end - this.s[m] + 6) / v < horizon) return false;
      }
      // ... and behind a short leg that leads straight on over the crossing
      if (this._straight(inc) === away && this._comingInto(inc, g.edgeLen[inc >> 1] + 6, horizon, 0)) return false;
    }
    return true;
  }

  /**
   * Will a vehicle that drives into `de` from behind be `dist` metres beyond the start of `de` within `horizon`
   * seconds? Looks up to three edges back, along the straight way in, while the distance is one a vehicle
   * covers in that time.
   */
  _comingInto(de, dist, horizon, depth) {
    if (dist >= horizon * LOOK_V) return false;
    const g = this.graph;
    const next = this._next;
    const back = g.startNode(de);
    for (let p = g.nodeAdj0[back]; p < g.nodeAdj0[back + 1]; p++) {
      const inc = g.adj[p] ^ 1;
      if (inc === (de ^ 1)) continue;
      const e2 = g.laneEnd(inc) + dist;
      for (let ent = this._head[inc]; ent >= 0; ent = next[ent]) {
        if (ent & 1) continue;
        const m = ent >> 1;
        const v = this.speed[m];
        if (v < 0.3) continue;
        let to = this.next[m];
        if (to < 0) to = this._straight(inc);
        if (to === de && (e2 - this.s[m]) / v < horizon) return true;
      }
      if (depth < 2 && this._straight(inc) === de && this._comingInto(inc, dist + g.edgeLen[inc >> 1], horizon, depth + 1)) return true;
    }
    return false;
  }

  /**
   * Call `fn(id)` for every mover whose front or tail is registered on a directed edge (debugging, sound).
   * @param {number} de @param {(id: number) => void} fn
   */
  forEachOn(de, fn) {
    for (let ent = this._head[de]; ent >= 0; ent = this._next[ent]) if (!(ent & 1)) fn(ent >> 1);
  }

  /* -------------------------------------------------------------------------------------------- private */

  /** The exit a vehicle arriving on `inc` takes when it does not say: the straightest drivable one. */
  /** The drivable edge straight on from the end of `inc` (−1: none). */
  straight(inc) {
    let v = this._str[inc];
    if (v === 0) v = this._str[inc] = this._straight(inc) + 2;
    return v - 2;
  }

  _straight(inc) {
    const g = this.graph;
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

  _givesWay(in1, out1, in2, out2, lights) {
    const g = this.graph;
    if (!lights) return g.yields(in1, out1, in2, out2);
    // Both have green: a left turn waits for oncoming traffic, a turn waits for whoever goes straight.
    const t1 = g.turn(in1, out1);
    const t2 = g.turn(in2, out2);
    if (t1 < -0.5 && t2 >= -0.5) return true;
    if (t2 < -0.5 && t1 >= -0.5) return false;
    if (out1 === out2) return Math.abs(t1) > Math.abs(t2) + 0.3 || (Math.abs(Math.abs(t1) - Math.abs(t2)) <= 0.3 && in1 > in2);
    return g.yields(in1, out1, in2, out2);
  }

  _link(ent, de) {
    const h = this._head[de];
    this._next[ent] = h;
    this._prev[ent] = -1;
    if (h >= 0) this._prev[h] = ent;
    this._head[de] = ent;
  }

  _unlink(ent, de) {
    const n = this._next[ent];
    const p = this._prev[ent];
    if (p >= 0) this._next[p] = n;
    else if (this._head[de] === ent) this._head[de] = n;
    if (n >= 0) this._prev[n] = p;
    this._next[ent] = -1;
    this._prev[ent] = -1;
  }

  _grow(cap) {
    cap = Math.max(16, cap | 0);
    const grow = (Type, old, n, fill) => {
      const a = new Type(n);
      if (fill !== undefined) a.fill(fill);
      if (old) a.set(old);
      return a;
    };
    /** Per-mover state, indexed by mover id. Read freely; write through the methods. */
    this.alive = grow(Uint8Array, this.alive, cap);
    this.kind = grow(Uint8Array, this.kind, cap);
    this.de = grow(Int32Array, this.de, cap, -1);
    this.lane = grow(Int8Array, this.lane, cap);
    this.lane2 = grow(Int8Array, this.lane2, cap, -1);
    this.s = grow(Float32Array, this.s, cap);
    this.len = grow(Float32Array, this.len, cap);
    this.wid = grow(Float32Array, this.wid, cap);
    this.speed = grow(Float32Array, this.speed, cap);
    /**
     * Not waiting for anything ahead, so that who comes up behind may pull out and pass (set by the owner of the
     * mover): 1 a bus at its stop, 2 a car halted at the kerb with its hazard lights on, or a machine that crawls.
     */
    this.halt = grow(Uint8Array, this.halt, cap);
    /** Inside a junction drawn as several nodes: the approach whose stop line it came over (-1 none). */
    this.entry = grow(Int32Array, this.entry, cap, -1);
    this.next = grow(Int32Array, this.next, cap, -1);
    this.from = grow(Int32Array, this.from, cap, -1);
    this.tailDe = grow(Int32Array, this.tailDe, cap, -1);
    this.tailLane = grow(Int8Array, this.tailLane, cap);
    this.tailOff = grow(Float32Array, this.tailOff, cap);
    this.still = grow(Float64Array, this.still, cap);
    this._next = grow(Int32Array, this._next, cap * 2, -1);
    this._prev = grow(Int32Array, this._prev, cap * 2, -1);
    if (!this._laneHit) this._laneHit = { de: -1, lane: 0, s: 0, offset: 0, dist: Infinity };
    this._cap = cap;
  }
}
