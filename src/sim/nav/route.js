/**
 * Vehicle routing on a `NavGraph`: A* between directed edges and the random-walk choice of ambient traffic.
 *
 * ```js
 * const path = createPath();
 * if (nav.router.route(fromDe, toDe, path)) { for (let i = 0; i < path.count; i++) path.des[i]; }
 * const next = nav.router.nextRandom(de, rng.next(), { cx, cz, radius: 500 });   // -1 = leaves the city here
 * ```
 * The search state lives in typed arrays owned by the router; a query allocates nothing (a path buffer only
 * grows when a route is longer than any before it).
 */
import { NODE, EDGE, DE } from './const.js';

/**
 * @typedef {Object} NavPath
 * @property {Int32Array} des directed edges (or directed walk lanes, for pedestrian routes), first to last
 * @property {Uint8Array} via pedestrian routes only: 1 when the step to this entry crosses a square in a
 *   straight line from the end node of the previous entry (see walk.js)
 * @property {number} count entries in use
 * @property {number} length metres
 * @property {number} cost what the search minimised (seconds for vehicles, weighted metres for pedestrians)
 */

/** @param {number} [capacity] @returns {NavPath} */
export function createPath(capacity = 256) {
  return { des: new Int32Array(capacity), via: new Uint8Array(capacity), count: 0, length: 0, cost: 0 };
}

/** Make room for `n` entries (allocates only when the path has to grow). */
export function reservePath(path, n) {
  if (path.des.length >= n) return;
  let cap = path.des.length || 64;
  while (cap < n) cap *= 2;
  path.des = new Int32Array(cap);
  path.via = new Uint8Array(cap);
}

/** Binary min-heap of (key, value) pairs in typed arrays. */
export class MinHeap {
  constructor(capacity = 4096) {
    this.keys = new Float32Array(capacity);
    this.vals = new Int32Array(capacity);
    this.n = 0;
    /** Key of the item `pop` returned last. */
    this.key = 0;
  }

  clear() {
    this.n = 0;
  }

  push(key, val) {
    if (this.n === this.keys.length) {
      const k = new Float32Array(this.n * 2);
      const v = new Int32Array(this.n * 2);
      k.set(this.keys);
      v.set(this.vals);
      this.keys = k;
      this.vals = v;
    }
    const keys = this.keys;
    const vals = this.vals;
    let i = this.n++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      keys[i] = keys[p];
      vals[i] = vals[p];
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
  }

  /** @returns {number} the value with the smallest key (its key is in `this.key`) */
  pop() {
    const keys = this.keys;
    const vals = this.vals;
    const top = vals[0];
    this.key = keys[0];
    const n = --this.n;
    if (n > 0) {
      const key = keys[n];
      const val = vals[n];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        keys[i] = keys[c];
        vals[i] = vals[c];
        i = c;
      }
      keys[i] = key;
      vals[i] = val;
    }
    return top;
  }
}

/** Relative attraction of a street class for ambient traffic, by priority rank (const.js CLASS_RANK). */
const RANK_WEIGHT = new Float32Array([0, 0.04, 0.3, 2, 2.5, 4, 6, 8, 8, 8, 8, 8, 8, 8, 8, 8]);

const _cand = new Int32Array(24);
const _weight = new Float32Array(24);

export class Router {
  /**
   * @param {import('./graph.js').NavGraph} graph
   * @param {import('./signals.js').Signals|null} [signals] adds the average wait at lights to the cost
   */
  constructor(graph, signals = null) {
    this.graph = graph;
    this.signals = signals;
    const D = graph.edgeCount * 2;
    this._g = new Float32Array(D);
    this._from = new Int32Array(D);
    this._seen = new Uint32Array(D);
    this._closed = new Uint32Array(D);
    this._id = 0;
    this._heap = new MinHeap(8192);
    /** Directed edges expanded by the last search. */
    this.expanded = 0;
    /**
     * Seconds a U-turn costs where the street goes on (at a junction or mid-block, as Russian rules allow
     * without a solid line); `Infinity` forbids it. Streets only: a tram cannot turn round on its track.
     * At a dead end turning round is always allowed (20 s).
     */
    this.uturnCost = graph.kind === 'streets' ? 45 : Infinity;
    /**
     * Directed edges nobody may enter right now (1 = closed), or null: the approach to the barrier of a raised
     * drawbridge (nav/draw.js keeps it). A route never runs over one unless it is the destination itself, and
     * ambient traffic turns away from it.
     * @type {Uint8Array|null}
     */
    this.blocked = null;
  }

  /**
   * Can a vehicle get from the end of `fromDe` to the start of `toDe` at all? A cheap test on precomputed
   * components (false means certainly not; true means probably).
   */
  reachable(fromDe, toDe) {
    const g = this.graph;
    if (!g.nodeScc) return true;
    const u = g.endNode(fromDe);
    const v = g.startNode(toDe);
    return g.nodeWcc[u] === g.nodeWcc[v] && g.nodeScc[v] <= g.nodeScc[u];
  }

  /**
   * Fastest route for a vehicle from one directed edge to another.
   * @param {number} fromDe the vehicle is on this directed edge
   * @param {number} toDe the destination (it is the last entry of the path)
   * @param {NavPath} path filled in: `des[0] === fromDe`, `des[count - 1] === toDe`
   * @param {Object} [opts]
   * @param {boolean} [opts.psv] public transport: may use bus lanes and bus-only streets
   * @param {boolean} [opts.private] may drive through private and gated edges freely (by default they are
   *   entered only when the destination lies on such an edge, and left freely when the route starts on one)
   * @param {number} [opts.maxSpeed] m/s, caps the speed used for the travel time (a carriage: 3)
   * @param {number} [opts.greed] heuristic weight, default 1.2 (1 = shortest time exactly, slower search)
   * @param {number} [opts.maxExpand] give up after this many expansions (default 400000)
   * @param {boolean} [opts.uturn] false: never turn round except at a dead end (default: allowed at
   *   `uturnCost`)
   * @returns {boolean} false when there is no route
   */
  route(fromDe, toDe, path, opts) {
    const g = this.graph;
    const D = g.edgeCount * 2;
    path.count = 0;
    path.length = 0;
    path.cost = 0;
    this.expanded = 0;
    if (!(fromDe >= 0 && fromDe < D && toDe >= 0 && toDe < D)) return false;
    if (fromDe !== toDe && !this.reachable(fromDe, toDe)) return false;
    const uturn = opts && opts.uturn === false ? Infinity : this.uturnCost;
    const psv = !!(opts && opts.psv);
    const priv = !!(opts && opts.private);
    const vmax = opts && opts.maxSpeed > 0 ? opts.maxSpeed : Infinity;
    const greed = opts && opts.greed > 0 ? opts.greed : 1.2;
    const maxExpand = opts && opts.maxExpand > 0 ? opts.maxExpand : 400000;
    const hSpeed = Math.min(vmax, 16.7);
    const gs = this._g;
    const from = this._from;
    const seen = this._seen;
    const closed = this._closed;
    const heap = this._heap;
    if (++this._id >= 0xffffffff) {
      seen.fill(0);
      closed.fill(0);
      this._id = 1;
    }
    const id = this._id;
    const { edgeA, edgeB, edgeLen, edgeSpeed, edgeFlags, edgeClass, classRank, nodeX, nodeZ, nodeAdj0, adj, deFlags } = g;
    const sig = this.signals ? this.signals.data.deGroup : null;
    const blocked = this.blocked;
    const destPrivate = (edgeFlags[toDe >> 1] & (EDGE.GATED | EDGE.PRIVATE)) !== 0;
    const target = toDe & 1 ? edgeB[toDe >> 1] : edgeA[toDe >> 1];
    const tx = nodeX[target];
    const tz = nodeZ[target];
    heap.clear();
    gs[fromDe] = 0;
    from[fromDe] = -1;
    seen[fromDe] = id;
    heap.push(0, fromDe);
    let expanded = 0;
    let found = fromDe === toDe;
    while (!found && heap.n > 0) {
      const de = heap.pop();
      if (closed[de] === id) continue;
      closed[de] = id;
      if (de === toDe) {
        found = true;
        break;
      }
      if (++expanded > maxExpand) break;
      const e = de >> 1;
      const node = de & 1 ? edgeA[e] : edgeB[e];
      const cost = gs[de];
      const a0 = nodeAdj0[node];
      const a1 = nodeAdj0[node + 1];
      const wasPrivate = (edgeFlags[e] & (EDGE.PRIVATE | EDGE.GATED)) !== 0;
      const wait = sig && sig[de] !== 255 ? 12 : 0;
      for (let p = a0; p < a1; p++) {
        const o = adj[p];
        if (!(deFlags[o] & DE.DRIVE) || closed[o] === id) continue;
        if (blocked !== null && blocked[o] && o !== toDe) continue;
        const oe = o >> 1;
        const f = edgeFlags[oe];
        if (f & EDGE.PSV && !psv) continue;
        let c = cost + wait;
        if (o === (de ^ 1)) {
          // turning round: free at a dead end, a detour of last resort where the street goes on
          let exits = 0;
          for (let q = a0; q < a1; q++) if (deFlags[adj[q]] & DE.DRIVE && adj[q] !== o) exits++;
          if (exits > 0) {
            // at junctions only (three or more ways): a mid-block turn would also be legal, but it multiplies
            // the search and rarely saves anything over the next junction
            if (uturn === Infinity || exits < 2) continue;
            c += uturn;
          } else c += 20;
        } else {
          const t = g.turn(de, o);
          if (t < -0.6) c += 5;
          else if (t > 0.6) c += 2;
        }
        if (!priv && !wasPrivate && f & (EDGE.GATED | EDGE.PRIVATE) && !(f & EDGE.PSV)) {
          // yards and private roads are entered only for a destination that lies in one, never to cut through
          if (!destPrivate) continue;
          if (o !== toDe) c += f & EDGE.GATED ? 180 : 120;
        }
        let v = edgeSpeed[oe] > 0 ? edgeSpeed[oe] : 3;
        if (v > vmax) v = vmax;
        const slow = classRank[edgeClass[oe]] <= 1 ? 1.3 : 1;
        c += (edgeLen[oe] / v) * slow;
        if (seen[o] === id && gs[o] <= c) continue;
        seen[o] = id;
        gs[o] = c;
        from[o] = de;
        const end = o & 1 ? edgeA[oe] : edgeB[oe];
        const h = o === toDe ? 0 : Math.hypot(nodeX[end] - tx, nodeZ[end] - tz) / hSpeed;
        heap.push(c + h * greed, o);
      }
    }
    this.expanded = expanded;
    if (!found) return false;
    let n = 0;
    for (let de = toDe; de >= 0; de = from[de]) n++;
    reservePath(path, n);
    let len = 0;
    let i = n;
    for (let de = toDe; de >= 0; de = from[de]) {
      path.des[--i] = de;
      path.via[i] = 0;
      len += edgeLen[de >> 1];
    }
    path.count = n;
    path.length = len;
    path.cost = gs[toDe];
    return true;
  }

  /**
   * Where ambient traffic goes next: a weighted random choice among the edges leaving the end node of `de`.
   * Big streets attract, going straight on is most likely, cul-de-sacs, yards, private and bus-only edges are
   * never entered, and near the rim of the simulated area turns that lead back in are strongly preferred, so
   * that traffic circulates instead of piling up at the border of the simulation.
   * @param {number} de the directed edge the vehicle is finishing
   * @param {number} u uniform random number in [0, 1) from the caller's seeded generator
   * @param {Object} [opts]
   * @param {number} [opts.cx] centre of the simulated area (world x) @param {number} [opts.cz]
   * @param {number} [opts.radius] its radius, metres
   * @param {boolean} [opts.psv] may use bus lanes
   * @param {(deOut: number) => number} [opts.weigh] the attraction of a way out in place of the class weight:
   *   the traffic system gives the flow the street should carry (life.md §3.4) times how far it is from full,
   *   so that the cars spread over the streets as the real traffic does instead of crowding the widest one
   * @returns {number} the next directed edge; -1 when the vehicle leaves the city here (BORDER node) or is stuck
   */
  nextRandom(de, u, opts) {
    const g = this.graph;
    const node = g.endNode(de);
    if (g.nodeFlags[node] & NODE.BORDER) return -1;
    const a0 = g.nodeAdj0[node];
    const a1 = g.nodeAdj0[node + 1];
    const psv = !!(opts && opts.psv);
    const rankIn = g.classRank[g.edgeClass[de >> 1]];
    const classed = g.kind === 'streets';
    let n = 0;
    let level = 0; // 2: through streets, 1: public, 0: anything drivable
    for (let pass = 2; pass >= 0 && n === 0; pass--) {
      level = pass;
      for (let p = a0; p < a1 && n < _cand.length; p++) {
        const o = g.adj[p];
        const f = g.deFlags[o];
        if (!(f & DE.DRIVE) || o === (de ^ 1)) continue;
        if (pass === 2 && !(f & DE.THROUGH)) {
          if (!(psv && g.edgeFlags[o >> 1] & EDGE.PSV)) continue;
        } else if (pass === 1 && !(f & DE.PUBLIC)) continue;
        _cand[n++] = o;
      }
    }
    if (n === 0) return g.deFlags[de ^ 1] & DE.DRIVE ? de ^ 1 : -1;
    if (n === 1) return _cand[0];
    const radius = opts && opts.radius > 0 ? opts.radius : 0;
    let pull = 0;
    let tx = 0;
    let tz = 0;
    if (radius > 0) {
      const dx = opts.cx - g.nodeX[node];
      const dz = opts.cz - g.nodeZ[node];
      const d = Math.hypot(dx, dz);
      if (d > radius * 0.5) {
        pull = 3 * Math.min(1.5, (d / radius - 0.5) / 0.5);
        tx = dx / d;
        tz = dz / d;
      }
    }
    const weigh = opts && opts.weigh ? opts.weigh : null;
    let total = 0;
    for (let i = 0; i < n; i++) {
      const o = _cand[i];
      const rank = g.classRank[g.edgeClass[o >> 1]];
      let w = level === 2 ? (weigh ? weigh(o) : RANK_WEIGHT[rank] || 1) : 1; // graphs without road classes: all equal
      // (a raised bridge: the caller's `weigh` decides how many still drive up to the barrier; without one, few)
      if (!weigh && this.blocked !== null && this.blocked[o]) w *= 0.05;
      const t = g.turn(de, o);
      if (Math.abs(t) < 0.5) w *= rank >= rankIn ? 3 : 1.5;
      else if (t < 0) w *= 0.7;
      if (pull > 0) {
        // towards the middle of the simulated area; nobody dives into a yard to turn round
        const f = Math.exp(pull * (g.deDirX[o] * tx + g.deDirZ[o] * tz));
        w *= classed && rank <= 2 && f > 1 ? 1 : f;
      }
      _weight[i] = w;
      total += w;
    }
    let x = u * total;
    for (let i = 0; i < n; i++) {
      x -= _weight[i];
      if (x < 0) return _cand[i];
    }
    return _cand[n - 1];
  }
}
