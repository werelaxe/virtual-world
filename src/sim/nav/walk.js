/**
 * `WalkNet`: where pedestrians walk on the street graph, how they get round a corner or across a street, and
 * routes between two places on foot.
 *
 * ## Vocabulary
 *
 * - A **walk lane** is one line along an edge: `side` 0 = the centre line (edges with the WALK flag: footways,
 *   paths, steps, pedestrian streets, yards and lanes shared with cars), `side` 1 = the pavement on the left of
 *   a -> b (`edgeSl`), `side` 2 = the pavement on the right (`edgeSr`).
 * - A **directed walk lane** is `wd = ((edge * 3 + side) << 1) | dir` (dir 1 walks b -> a). Helpers:
 *   `walkLane(edge, side, dir)`, `wdEdge(wd)`, `wdSide(wd)`, `wd & 1`, `wd ^ 1` (the same lane walked back).
 * - `s` is metres along the direction of walking, as for vehicles. `sample(wd, s, lateral, out)` gives the
 *   point `lateral` metres to the right of the line (people keep right: use a positive lateral).
 * - At the end node a walker takes a **step** (`WalkStep`) to the next lane: the last stretch of the old lane
 *   is cut off at `sEnd`, a straight segment leads from `(x0, z0)` to `(x1, z1)`, and the new lane begins at
 *   `sStart`. Round a corner the segment has no length. Across a carriageway the segment IS the crossing:
 *   `cross` tells its kind and `key` is the handle for `signals.pedestrian(key)`, `occupancy.crossEnter(key)`
 *   and the other crossing calls.
 *
 * ```js
 * const walk = ctx.world.nav.walk;
 * const wd = walk.nearest(x, z, 20, hit);                    // nearest pavement or path
 * walk.sample(wd, s, 0.6, p);                                // p.x p.y p.z p.hx p.hz
 * const next = walk.nextRandom(wd, rng.next(), { cx, cz, radius: 250 });
 * walk.step(wd, next, step);                                 // step.sEnd, step.x0 ... step.cross, step.key
 * walk.route(fromWd, toWd, path);                            // path.des[i] are directed walk lanes
 * ```
 */
import { NODE, EDGE, DE, CROSS, FREE_CROSS_MAX_RANK } from './const.js';
import { MinHeap, reservePath } from './route.js';

/** @returns {number} directed walk lane */
export const walkLane = (edge, side, dir) => ((edge * 3 + side) << 1) | dir;
export const wdEdge = (wd) => ((wd >> 1) / 3) | 0;
export const wdSide = (wd) => (wd >> 1) % 3;
/** The directed edge a directed walk lane runs along. */
export const wdDe = (wd) => ((((wd >> 1) / 3) | 0) << 1) | (wd & 1);

/**
 * @typedef {Object} WalkStep how a walker gets from the end of one lane onto the next; create with
 *   `createWalkStep()` and reuse
 * @property {number} wdIn @property {number} wdOut @property {number} node
 * @property {boolean} allowed false when the step would cross a carriageway where nobody may cross
 * @property {number} cost metres-equivalent the route search adds for this step
 * @property {number} cross `CROSS.NONE` (0) no carriageway is crossed; `CROSS.FREE` (1) a quiet or shared
 *   street crossed anywhere; `CROSS.ZEBRA` (2) an unsignalled crossing; `CROSS.SIGNAL` (3) a crossing with lights
 * @property {number} key handle of the crossing: the directed street edge that arrives at `node` along the
 *   carriageway being crossed (-1 when `cross` is 0). Pass it to `signals.pedestrian`, `occupancy.cross*`
 * @property {number} key2 a second carriageway crossed in the same step (-1 normally)
 * @property {number} sEnd where to leave `wdIn` (s along it)
 * @property {number} sStart where `wdOut` is joined (s along it)
 * @property {number} x0 @property {number} z0 @property {number} y0 start of the segment
 * @property {number} x1 @property {number} z1 @property {number} y1 end of the segment
 * @property {number} length metres of the segment
 * @property {number} width width of the carriageway crossed, metres (0 without a crossing)
 */

/** @returns {WalkStep} */
export function createWalkStep() {
  return {
    wdIn: -1,
    wdOut: -1,
    node: -1,
    allowed: false,
    cost: 0,
    cross: 0,
    key: -1,
    key2: -1,
    sEnd: 0,
    sStart: 0,
    x0: 0,
    z0: 0,
    y0: 0,
    x1: 0,
    z1: 0,
    y1: 0,
    length: 0,
    width: 0,
  };
}

/**
 * @typedef {Object} WalkHit result of `WalkNet.nearest`
 * @property {number} wd directed walk lane (dir 0), -1 when nothing is in range
 * @property {number} s metres along a -> b @property {number} dist distance to the walking line
 * @property {number} lateral where the point lies across the lane, metres right of a -> b from the line
 */

/** @returns {WalkHit} */
export function createWalkHit() {
  return { wd: -1, s: 0, dist: Infinity, lateral: 0 };
}

const _sample = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _opt = new Int32Array(64);
const _optW = new Float32Array(64);
const _optK = new Uint8Array(64);
// result of _analyse
const _an = { cost: 0, cross: 0, key: -1, key2: -1, width: 0, legA: -1, legB: -1 };

export class WalkNet {
  /**
   * @param {import('./graph.js').NavGraph} graph the street graph
   * @param {Array<{name: string, rings: Float32Array[], bbox: number[], area: number, gates: Int32Array}>} [squares]
   */
  constructor(graph, squares = []) {
    this.graph = graph;
    /** Pedestrian squares: `{ name, rings (world x, z pairs; outer first), bbox [minX, minZ, maxX, maxZ], area, gates }`. */
    this.squares = squares;
    /** Node -> indices of the squares it is a gate of. @type {Map<number, number[]>} */
    this.gateSquares = new Map();
    squares.forEach((sq, i) => {
      for (const n of sq.gates) {
        const list = this.gateSquares.get(n);
        if (list) list.push(i);
        else this.gateSquares.set(n, [i]);
      }
    });
    this._leg = graph.signals ? graph.signals.deLeg : null;
    this._g = null;
    this._from = null;
    this._seen = null;
    this._closed = null;
    this._via = null;
    this._id = 0;
    this._heap = null;
    this._step = createWalkStep();
    /** Directed walk lanes that lead nowhere and run out into car lanes: metres left out at their end (pavement.js). */
    this.cuts = new Map();
    const wc = graph.walkCut;
    if (wc) for (let i = 0; i < wc.wd.length; i++) this.cuts.set(wc.wd[i], wc.cut[i]);
    /** Directed walk lanes whose kerb at a crossing is on the way of a tram or a car: how far before the node to wait. */
    this.holds = new Map();
    const wh = graph.walkHold;
    if (wh) for (let i = 0; i < wh.wd.length; i++) this.holds.set(wh.wd[i], wh.d[i]);
    /** Pavements and footways beside a tram track (`edge * 3 + side`): half of the width the trams leave to walk on. */
    this.bands = new Map();
    const wb = graph.walkBand;
    if (wb) for (let i = 0; i < wb.id.length; i++) this.bands.set(wb.id[i], wb.half[i]);
    /** Footways that lie inside a car lane: edge -> metres to the right of a -> b where people walk beside it. */
    this.shifts = new Map();
    const ws = graph.walkShift;
    if (ws) for (let i = 0; i < ws.e.length; i++) this.shifts.set(ws.e[i], ws.d[i]);
    /** See `_ends`. */
    this._lasts = new Map();
    this._lastOut = new Int32Array(64);
    this._lastStep = createWalkStep();
    /** Lanes expanded by the last route search. */
    this.expanded = 0;
  }

  /* --------------------------------------------------------------------------------------------- lanes */

  /** May a pedestrian walk on this side of this edge? (side 0 centre, 1 left, 2 right of a -> b) */
  walkable(edge, side) {
    const g = this.graph;
    if (side === 0) return (g.edgeFlags[edge] & EDGE.WALK) !== 0;
    return (side === 1 ? g.edgeSl[edge] : g.edgeSr[edge]) > 0;
  }

  /** Lateral position of the walking line, metres to the right of the direction of walking. */
  offset(wd) {
    const g = this.graph;
    const e = wdEdge(wd);
    const side = wdSide(wd);
    if (side === 0) {
      const d = this.shifts.size > 0 ? this.shifts.get(e) : undefined;
      return d === undefined ? 0 : wd & 1 ? -d : d;
    }
    const ab = side === 1 ? -g.edgeSl[e] : g.edgeSr[e];
    return wd & 1 ? -ab : ab;
  }

  /** Half of the width people can use around the walking line, metres. */
  halfWidth(wd) {
    const g = this.graph;
    const e = wdEdge(wd);
    const side = wdSide(wd);
    const hw = g.edgeWidth[e] * 0.5;
    const free = side === 0 ? Math.max(0.5, hw) : Math.max(0.5, Math.min(3, (side === 1 ? g.edgeSl[e] : g.edgeSr[e]) - hw));
    const band = this.bands.size > 0 ? this.bands.get(wd >> 1) : undefined;
    return band < free ? band : free;
  }

  /** Length of the lane, metres (the length of its edge). */
  length(wd) {
    return this.graph.edgeLen[wdEdge(wd)];
  }

  /** How far a walker with nowhere to go from there walks along the lane: its length, less where it lies in the road. */
  reach(wd) {
    const len = this.graph.edgeLen[wdEdge(wd)];
    const cut = this.cuts.size > 0 ? this.cuts.get(wd) : undefined;
    return cut === undefined ? len : len - cut;
  }

  /**
   * Is `s` on the part of the lane nobody walks on, at either end of it: past the end of a cut lane (see `reach`), or
   * past the kerb where its walkers leave it to cross (the lane itself runs on to the node, out on the roadway)?
   */
  offLimits(wd, s) {
    return s > this.last(wd) || this.graph.edgeLen[wdEdge(wd)] - s > this.last(wd ^ 1);
  }

  /** The furthest anybody gets along the lane: the last of the places its walkers step off it. */
  last(wd) {
    return this._ends(wd)[0];
  }

  /** The first of those places: who has not chosen his way before it comes past the kerb he should wait at. */
  first(wd) {
    return this._ends(wd)[1];
  }

  /** The last and the first place where walkers leave the lane at its end, cached. */
  _ends(wd) {
    let v = this._lasts.get(wd);
    if (v !== undefined) return v;
    v = [0, Infinity];
    const out = this._lastOut;
    const n = this.options(wd, out, null, 100);
    for (let k = 0; k < n; k++) {
      const s = this.step(wd, out[k], this._lastStep).sEnd;
      v[0] = Math.max(v[0], s);
      v[1] = Math.min(v[1], s);
    }
    if (n === 0) v[0] = v[1] = this.reach(wd);
    this._lasts.set(wd, v);
    return v;
  }

  /** Node the directed lane ends at. */
  endNode(wd) {
    return this.graph.endNode(wdDe(wd));
  }

  /** Node the directed lane starts at. */
  startNode(wd) {
    return this.graph.startNode(wdDe(wd));
  }

  /**
   * Position, heading and height on a walk lane.
   * @param {number} wd @param {number} s metres along the direction of walking
   * @param {number} lateral metres to the right of the walking line
   * @param {import('./graph.js').NavSample} out
   * @param {0|2} [mode] 2 (default) with the height of the pavement, 0 without height
   */
  sample(wd, s, lateral, out, mode = 2) {
    return this.graph.sample(wdDe(wd), s, this.offset(wd) + lateral, out, mode);
  }

  /**
   * Nearest walking line to a point.
   * @param {number} x @param {number} z @param {number} maxDist
   * @param {WalkHit} out
   * @returns {number} directed walk lane with dir 0, or -1
   */
  nearest(x, z, maxDist, out) {
    const g = this.graph;
    const grid = g.grid;
    out.wd = -1;
    out.dist = Infinity;
    let best = maxDist;
    const reach = maxDist + 20;
    const i0 = Math.max(0, Math.floor((x - reach - grid.minX) / grid.cell));
    const i1 = Math.min(grid.cols - 1, Math.floor((x + reach - grid.minX) / grid.cell));
    const j0 = Math.max(0, Math.floor((z - reach - grid.minZ) / grid.cell));
    const j1 = Math.min(grid.rows - 1, Math.floor((z + reach - grid.minZ) / grid.cell));
    const stamp = g._stamp;
    const id = g._nextQuery();
    const { vx, vz, vs, edgeV0, edgeFlags, edgeSl, edgeSr } = g;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const c = j * grid.cols + i;
        for (let q = grid.start[c]; q < grid.start[c + 1]; q++) {
          const e = grid.items[q];
          if (stamp[e] === id) continue;
          stamp[e] = id;
          const centre = (edgeFlags[e] & EDGE.WALK) !== 0;
          const sl = edgeSl[e];
          const sr = edgeSr[e];
          if (!centre && !(sl > 0) && !(sr > 0)) continue;
          for (let v = edgeV0[e], v1 = edgeV0[e + 1] - 1; v < v1; v++) {
            const ax = vx[v];
            const az = vz[v];
            const dx = vx[v + 1] - ax;
            const dz = vz[v + 1] - az;
            const l = Math.hypot(dx, dz);
            if (!(l > 0)) continue;
            const ux = dx / l;
            const uz = dz / l;
            let along = (x - ax) * ux + (z - az) * uz;
            const lat = (x - ax) * -uz + (z - az) * ux;
            const over = along < 0 ? -along : along > l ? along - l : 0;
            if (over > best) continue;
            along = along < 0 ? 0 : along > l ? l : along;
            for (let side = 0; side < 3; side++) {
              let res;
              if (side === 0) {
                if (!centre) continue;
                res = lat;
              } else if (side === 1) {
                if (!(sl > 0)) continue;
                res = lat + sl;
              } else {
                if (!(sr > 0)) continue;
                res = lat - sr;
              }
              const d = Math.hypot(res, over);
              if (d < best) {
                best = d;
                out.wd = walkLane(e, side, 0);
                out.s = vs[v] + along;
                out.dist = d;
                out.lateral = res;
              }
            }
          }
        }
      }
    }
    return out.wd;
  }

  /* --------------------------------------------------------------------------------------------- steps */

  /**
   * Every lane a walker can take from the end of `wdIn` (turning back on the same lane is not listed).
   * @param {number} wdIn
   * @param {Int32Array} out receives directed walk lanes
   * @param {Float32Array} [costs] receives the step cost of each
   * @param {number} [maxCost] leave out steps that cost more (default: no limit)
   * @param {Uint8Array} [kinds] receives the kind of crossing of each (`CROSS.*`)
   * @returns {number} how many were written
   */
  options(wdIn, out, costs, maxCost = Infinity, kinds) {
    const g = this.graph;
    const node = g.endNode(wdDe(wdIn));
    let n = 0;
    for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
      const o = g.adj[p];
      const e = o >> 1;
      for (let side = 0; side < 3; side++) {
        if (!this.walkable(e, side)) continue;
        const wd = walkLane(e, side, o & 1);
        if (wd === (wdIn ^ 1)) continue;
        this._analyse(wdIn, wd, node);
        if (!(_an.cost < Infinity && _an.cost <= maxCost)) continue;
        if (n >= out.length) return n;
        out[n] = wd;
        if (costs) costs[n] = _an.cost;
        if (kinds) kinds[n] = _an.cross;
        n++;
      }
    }
    return n;
  }

  /**
   * The geometry and the rules of the step from the end of `wdIn` onto `wdOut` (which must leave the node
   * `wdIn` ends at).
   * @param {number} wdIn @param {number} wdOut
   * @param {WalkStep} out
   * @returns {WalkStep} `out`
   */
  step(wdIn, wdOut, out) {
    const g = this.graph;
    const deIn = wdDe(wdIn);
    const deOut = wdDe(wdOut);
    const node = g.endNode(deIn);
    this._analyse(wdIn, wdOut, node);
    out.wdIn = wdIn;
    out.wdOut = wdOut;
    out.node = node;
    out.cost = _an.cost;
    out.allowed = _an.cost < Infinity;
    out.cross = _an.cross;
    out.key = _an.key;
    out.key2 = _an.key2;
    out.width = _an.width;
    const lenIn = g.edgeLen[deIn >> 1];
    const lenOut = g.edgeLen[deOut >> 1];
    // Both lanes as lines leaving the node: point(t) = N + u * t + r * o, r = right of u.
    const u1x = g.deDirX[deIn ^ 1];
    const u1z = g.deDirZ[deIn ^ 1];
    const o1 = -this.offset(wdIn);
    const u2x = g.deDirX[deOut];
    const u2z = g.deDirZ[deOut];
    const o2 = this.offset(wdOut);
    const max1 = Math.min(lenIn * 0.9, 30);
    const max2 = Math.min(lenOut * 0.9, 30);
    let t1 = o1 !== 0 || o2 !== 0 ? Math.min(2, lenIn * 0.45) : 0;
    let t2 = o1 !== 0 || o2 !== 0 ? Math.min(2, lenOut * 0.45) : 0;
    let met = false;
    if (_an.cross === CROSS.NONE) {
      // a corner: where the two walking lines meet
      const bx = -u2z * o2 + u1z * o1;
      const bz = u2x * o2 - u1x * o1;
      const det = -u1x * u2z + u2x * u1z;
      if (Math.abs(det) > 0.08) {
        const a = (-bx * u2z + u2x * bz) / det;
        const b = (u1x * bz - u1z * bx) / det;
        if (a >= 0 && b >= 0 && a <= max1 && b <= max2) {
          t1 = a;
          t2 = b;
          met = true;
        }
      }
      // two ways that part at a sharp angle: their pavements meet far out, or not at all, and the point between them
      // near the node is roadway. Over from one to the other where both are clear of it
      if (!met && (o1 !== 0 || o2 !== 0)) {
        t1 = Math.min(Math.max(t1, this._clearOf(deOut, u1x, u1z, o1)), Math.min(lenIn * 0.9, 60));
        t2 = Math.min(Math.max(t2, this._clearOf(deIn ^ 1, u2x, u2z, o2)), Math.min(lenOut * 0.9, 60));
      }
      if (this.holds.size > 0 && (o1 !== 0 || o2 !== 0)) {
        t1 = Math.min(Math.max(t1, this.holds.get(wdIn) || 0), lenIn * 0.9);
        t2 = Math.min(Math.max(t2, this.holds.get(wdOut ^ 1) || 0), lenOut * 0.9);
      }
    } else {
      // a crossing: stop at the near kerb, land on the far kerb
      const a0 = g.nodeAdj0[node];
      const legIn = g.legIndex(deIn ^ 1);
      const legOut = g.legIndex(deOut);
      for (let k = 0; k < 2; k++) {
        const key = k === 0 ? _an.key : _an.key2;
        if (key < 0) continue;
        const leg = g.legIndex(key ^ 1);
        const lx = g.deDirX[g.adj[a0 + leg]];
        const lz = g.deDirZ[g.adj[a0 + leg]];
        const c = g.edgeWidth[key >> 1] * 0.5 + 0.4;
        if (leg !== legIn) t1 = Math.max(t1, clear(lx, lz, u1x, u1z, o1, c));
        if (leg !== legOut) t2 = Math.max(t2, clear(lx, lz, u2x, u2z, o2, c));
      }
      // and clear of the street next to it on the side of that pavement (a slip road that parts there)
      if (o1 !== 0) t1 = Math.max(t1, this._clearOf(this._beside(node, legIn, o1), u1x, u1z, o1));
      if (o2 !== 0) t2 = Math.max(t2, this._clearOf(this._beside(node, legOut, o2), u2x, u2z, o2));
      if (this.holds.size > 0) {
        const h1 = this.holds.get(wdIn);
        const h2 = this.holds.get(wdOut ^ 1);
        if (h1 > t1) t1 = h1;
        if (h2 > t2) t2 = h2;
      }
      t1 = Math.min(t1, max1);
      t2 = Math.min(t2, max2);
    }
    out.sEnd = lenIn - t1;
    out.sStart = t2;
    g.sample(deIn, out.sEnd, this.offset(wdIn), _sample, 2);
    out.x0 = _sample.x;
    out.z0 = _sample.z;
    out.y0 = _sample.y;
    g.sample(deOut, out.sStart, this.offset(wdOut), _sample, 2);
    out.x1 = _sample.x;
    out.z1 = _sample.z;
    out.y1 = _sample.y;
    out.length = Math.hypot(out.x1 - out.x0, out.z1 - out.z0);
    return out;
  }

  /** The leg of `node` next to leg `k` on the side its pavement lies on (`o` metres right of it), as a directed edge. */
  _beside(node, k, o) {
    const g = this.graph;
    const a0 = g.nodeAdj0[node];
    const d = g.nodeAdj0[node + 1] - a0;
    return g.adj[a0 + ((o > 0 ? k + 1 : k - 1 + d) % d)];
  }

  /** From how far on along `u` the line `o` metres right of it is clear of the carriageway of the leg `de`. */
  _clearOf(de, ux, uz, o) {
    const g = this.graph;
    if (!((g.deFlags[de] | g.deFlags[de ^ 1]) & DE.DRIVE)) return 0;
    const lx = g.deDirX[de];
    const lz = g.deDirZ[de];
    const t = clear(lx, lz, ux, uz, o, g.edgeWidth[de >> 1] * 0.5 + 0.4);
    // (the leg begins at the node: where it leads the other way, the line is soon beside its start and past it)
    const cs = lx * ux + lz * uz;
    return cs < -0.05 ? Math.max(0, Math.min(t, (o * (lx * uz - lz * ux)) / cs)) : t;
  }

  /**
   * Where an ambient walker goes next. People mostly keep walking along their street (over the side streets
   * on the way); they turn corners, sometimes change sides at a zebra or at lights, rarely cross a quiet street
   * between crossings, and hardly ever wander into a yard. Near the rim of the simulated area they prefer to
   * turn back in.
   * @param {number} wdIn the lane the walker is finishing
   * @param {number} u uniform random number in [0, 1) from the caller's seeded generator
   * @param {Object} [opts]
   * @param {number} [opts.cx] centre of the simulated area @param {number} [opts.cz]
   * @param {number} [opts.radius] metres
   * @param {number} [opts.crossing] multiplier on the likelihood of steps that cross a street (default 1)
   * @returns {number} the next directed walk lane; `wdIn ^ 1` (turn back) at a dead end
   */
  nextRandom(wdIn, u, opts) {
    const g = this.graph;
    const n = this.options(wdIn, _opt, _optW, 100, _optK);
    if (n === 0) return wdIn ^ 1;
    const node = g.endNode(wdDe(wdIn));
    const radius = opts && opts.radius > 0 ? opts.radius : 0;
    const crossing = opts && opts.crossing !== undefined ? opts.crossing : 1;
    let pull = 0;
    let tx = 0;
    let tz = 0;
    if (radius > 0) {
      const dx = opts.cx - g.nodeX[node];
      const dz = opts.cz - g.nodeZ[node];
      const d = Math.hypot(dx, dz);
      if (d > radius * 0.6) {
        pull = 3 * Math.min(1.5, (d / radius - 0.6) / 0.4);
        tx = dx / d;
        tz = dz / d;
      }
    }
    const deIn = wdDe(wdIn);
    const sideIn = wdSide(wdIn);
    const handIn = sideIn === 0 ? 0 : (sideIn === 2) === ((wdIn & 1) === 0) ? 1 : -1;
    let total = 0;
    for (let i = 0; i < n; i++) {
      const wd = _opt[i];
      const cost = _optW[i];
      const de = wdDe(wd);
      const e = de >> 1;
      const f = g.edgeFlags[e];
      let w = 1;
      // straight on = the same direction on the same hand of the street (not over to the other pavement)
      const handOut = wdSide(wd) === 0 ? 0 : (wdSide(wd) === 2) === ((wd & 1) === 0) ? 1 : -1;
      const straight = Math.abs(g.turn(deIn, de)) < 0.6 && (handIn === 0 || handOut === 0 || handIn === handOut);
      const kind = _optK[i];
      // Going straight on over the mouth of a side street is simply walking along the street; turning across
      // a carriageway is a decision to change sides.
      if (kind === CROSS.NONE) w = straight ? 4 : 1.5;
      else if (kind !== CROSS.FREE) w = straight ? 3 : 0.6 * crossing; // zebra or lights
      else if (cost < 8) w = straight ? 3 : 1; // a lane shared with cars
      else w = straight ? 2 : 0.12 * crossing; // a quiet street, between crossings
      if (straight && (wdSide(wd) === 0) === (sideIn === 0)) w *= 1.5; // stay on the same kind of lane
      if (f & (EDGE.PRIVATE | EDGE.GATED)) w *= 0.05;
      else if (wdSide(wd) === 0 && (g.deFlags[e * 2] | g.deFlags[e * 2 + 1]) & DE.DRIVE) w *= 0.25; // yards
      if (f & EDGE.TUNNEL) w *= 0.1;
      if (pull > 0) w *= Math.exp(pull * (g.deDirX[de] * tx + g.deDirZ[de] * tz));
      _optW[i] = w;
      total += w;
    }
    let x = u * total;
    for (let i = 0; i < n; i++) {
      x -= _optW[i];
      if (x < 0) return _opt[i];
    }
    return _opt[n - 1];
  }

  /* -------------------------------------------------------------------------------------------- routes */

  /**
   * Is there a walk at all between two lanes? A lookup in precomputed components: islands of footways that
   * touch nothing else (a path in a closed courtyard, a pier) answer false at once instead of after a search
   * of the whole city.
   * @param {number} fromWd @param {number} toWd
   */
  connected(fromWd, toWd) {
    const comp = this.graph.walkComp;
    if (!comp) return true;
    return comp[this.graph.startNode(wdDe(fromWd))] === comp[this.graph.endNode(wdDe(toWd))];
  }

  /**
   * Shortest walk between two lanes: along pavements, footways and paths, across streets at crossings (and
   * anywhere on quiet streets), straight across squares.
   * @param {number} fromWd the walker is on this directed walk lane
   * @param {number} toWd the destination lane; either direction of it ends the search
   * @param {import('./route.js').NavPath} path filled in: `des` are directed walk lanes, `via[i]` is 1 when the
   *   walker reaches `des[i]` by walking straight across a square from the end node of `des[i - 1]` to the
   *   start node of `des[i]`. `des[0]` is `fromWd`, or `fromWd ^ 1` when the way leads back: the walker turns
   *   round first (pass `turn: false` to forbid that)
   * @param {{maxExpand?: number, greed?: number, turn?: boolean, squares?: Array<{gates: Int32Array}>, gateSquares?: Map<number, number[]>}} [opts]
   *   `squares`, `gateSquares`: used in place of those of the net (the guide adds the underpasses to them)
   * @returns {boolean} false when there is no route
   */
  route(fromWd, toWd, path, opts) {
    const g = this.graph;
    const S = g.edgeCount * 6;
    path.count = 0;
    path.length = 0;
    path.cost = 0;
    this.expanded = 0;
    if (!(fromWd >= 0 && fromWd < S && toWd >= 0 && toWd < S)) return false;
    if (!this.connected(fromWd, toWd)) return false;
    if (!this._g) {
      this._g = new Float32Array(S);
      this._from = new Int32Array(S);
      this._seen = new Uint32Array(S);
      this._closed = new Uint32Array(S);
      this._via = new Uint8Array(S);
      this._heap = new MinHeap(8192);
    }
    const gs = this._g;
    const from = this._from;
    const seen = this._seen;
    const closed = this._closed;
    const via = this._via;
    const heap = this._heap;
    if (++this._id >= 0xffffffff) {
      seen.fill(0);
      closed.fill(0);
      this._id = 1;
    }
    const id = this._id;
    const squares = (opts && opts.squares) || this.squares;
    const gateSquares = (opts && opts.gateSquares) || this.gateSquares;
    const greed = opts && opts.greed > 0 ? opts.greed : 1.15;
    const maxExpand = opts && opts.maxExpand > 0 ? opts.maxExpand : 600000;
    const { nodeX, nodeZ, nodeAdj0, adj, edgeLen, edgeFlags, edgeSl, edgeSr } = g;
    const goal = toWd >> 1;
    const ta = g.edgeA[wdEdge(toWd)];
    const tb = g.edgeB[wdEdge(toWd)];
    const tx = (nodeX[ta] + nodeX[tb]) * 0.5;
    const tz = (nodeZ[ta] + nodeZ[tb]) * 0.5;
    const slack = edgeLen[wdEdge(toWd)] * 0.5;
    heap.clear();
    gs[fromWd] = 0;
    from[fromWd] = -1;
    via[fromWd] = 0;
    seen[fromWd] = id;
    heap.push(0, fromWd);
    if (!opts || opts.turn !== false) {
      // turning round on the spot costs a little, so that it only happens when it saves real distance
      const back = fromWd ^ 1;
      gs[back] = 3;
      from[back] = -1;
      via[back] = 0;
      seen[back] = id;
      heap.push(3, back);
    }
    let expanded = 0;
    let end = fromWd >> 1 === goal ? fromWd : -1;
    this._qid = id;
    this._qgoal = goal;
    this._qtx = tx;
    this._qtz = tz;
    this._qslack = slack;
    this._qgreed = greed;
    while (end < 0 && heap.n > 0) {
      const wd = heap.pop();
      if (closed[wd] === id) continue;
      closed[wd] = id;
      if (wd >> 1 === goal) {
        end = wd;
        break;
      }
      if (++expanded > maxExpand) break;
      const de = wdDe(wd);
      const e = de >> 1;
      const node = de & 1 ? g.edgeA[e] : g.edgeB[e];
      const f = edgeFlags[e];
      const base = gs[wd] + edgeLen[e] * (f & (EDGE.PRIVATE | EDGE.GATED) ? 3 : 1);
      for (let p = nodeAdj0[node]; p < nodeAdj0[node + 1]; p++) {
        const o = adj[p];
        const oe = o >> 1;
        const centre = (edgeFlags[oe] & EDGE.WALK) !== 0;
        for (let side = 0; side < 3; side++) {
          if (side === 0 ? !centre : !((side === 1 ? edgeSl[oe] : edgeSr[oe]) > 0)) continue;
          const next = walkLane(oe, side, o & 1);
          if (next === (wd ^ 1) || closed[next] === id) continue;
          this._analyse(wd, next, node);
          if (_an.cost === Infinity) continue;
          this._relax(next, base + _an.cost, wd, 0);
        }
      }
      const sq = gateSquares.get(node);
      if (sq) {
        for (let q = 0; q < sq.length; q++) {
          const gates = squares[sq[q]].gates;
          for (let k = 0; k < gates.length; k++) {
            const m = gates[k];
            if (m === node) continue;
            const d = Math.hypot(nodeX[m] - nodeX[node], nodeZ[m] - nodeZ[node]) + 1;
            for (let p = nodeAdj0[m]; p < nodeAdj0[m + 1]; p++) {
              const o = adj[p];
              const oe = o >> 1;
              for (let side = 0; side < 3; side++) {
                if (!this.walkable(oe, side)) continue;
                this._relax(walkLane(oe, side, o & 1), base + d, wd, 1);
              }
            }
          }
        }
      }
    }
    this.expanded = expanded;
    if (end < 0) return false;
    let n = 0;
    for (let wd = end; wd >= 0; wd = from[wd]) n++;
    reservePath(path, n);
    let len = 0;
    let i = n;
    for (let wd = end; wd >= 0; wd = from[wd]) {
      path.des[--i] = wd;
      path.via[i] = via[wd];
      len += edgeLen[wdEdge(wd)];
    }
    path.count = n;
    path.length = len;
    path.cost = gs[end] + edgeLen[wdEdge(end)];
    return true;
  }

  /* ------------------------------------------------------------------------------------------- squares */

  /** Index of the pedestrian square that contains a world point, -1 when none does. */
  squareAt(x, z) {
    const sq = this.squares;
    for (let i = 0; i < sq.length; i++) {
      const b = sq[i].bbox;
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
      if (this.inSquare(i, x, z)) return i;
    }
    return -1;
  }

  /** True when a world point lies inside square `i` (holes excluded). */
  inSquare(i, x, z) {
    const rings = this.squares[i].rings;
    if (!inRing(x, z, rings[0])) return false;
    for (let h = 1; h < rings.length; h++) if (inRing(x, z, rings[h])) return false;
    return true;
  }

  /**
   * A point inside a square, for people who stand or stroll there.
   * @param {number} i square index
   * @param {() => number} next uniform random numbers (a seeded `Rng.next` bound to its object)
   * @param {{x: number, z: number}} out
   * @returns {boolean} false when no point was found in 24 tries (out holds the centre of the bounding box)
   */
  randomPoint(i, next, out) {
    const b = this.squares[i].bbox;
    for (let k = 0; k < 24; k++) {
      const x = b[0] + (b[2] - b[0]) * next();
      const z = b[1] + (b[3] - b[1]) * next();
      if (this.inSquare(i, x, z)) {
        out.x = x;
        out.z = z;
        return true;
      }
    }
    out.x = (b[0] + b[2]) * 0.5;
    out.z = (b[1] + b[3]) * 0.5;
    return false;
  }

  /* ------------------------------------------------------------------------------------------- private */

  /** Route search: offer lane `wd` at cost `c` (reached from `parent`; `v` = 1 across a square). */
  _relax(wd, c, parent, v) {
    const id = this._qid;
    const gs = this._g;
    if (this._closed[wd] === id || (this._seen[wd] === id && gs[wd] <= c)) return;
    const g = this.graph;
    this._seen[wd] = id;
    gs[wd] = c;
    this._from[wd] = parent;
    this._via[wd] = v;
    const de = wdDe(wd);
    const n2 = de & 1 ? g.edgeA[de >> 1] : g.edgeB[de >> 1];
    const h =
      wd >> 1 === this._qgoal ? 0 : Math.max(0, Math.hypot(g.nodeX[n2] - this._qtx, g.nodeZ[n2] - this._qtz) - this._qslack);
    this._heap.push(c + g.edgeLen[de >> 1] + h * this._qgreed, wd);
  }

  /**
   * Which carriageways does the step from `wdIn` to `wdOut` cross at `node`, and what does it cost?
   * The legs of the node are sorted clockwise; the pavement corner between leg k and leg k + 1 is sector k.
   * A lane on the clockwise side of its leg ends in sector k, one on the other side in sector k - 1, a centre
   * line touches both. Getting from one sector to another means crossing every leg in between, clockwise or
   * the other way round, whichever is cheaper. Result in `_an`.
   */
  _analyse(wdIn, wdOut, node) {
    const g = this.graph;
    const a0 = g.nodeAdj0[node];
    const d = g.nodeAdj0[node + 1] - a0;
    const deIn = wdDe(wdIn) ^ 1; // as a leg leaving the node
    const deOut = wdDe(wdOut);
    let li = -1;
    let lo = -1;
    for (let k = 0; k < d; k++) {
      const o = g.adj[a0 + k];
      if (o === deIn) li = k;
      if (o === deOut) lo = k;
    }
    _an.cost = Infinity;
    _an.cross = 0;
    _an.key = -1;
    _an.key2 = -1;
    _an.width = 0;
    if (li < 0 || lo < 0) return;
    const sideIn = wdSide(wdIn);
    const sideOut = wdSide(wdOut);
    // does the lane touch the clockwise sector (k) / the counter-clockwise sector (k - 1) of its leg?
    const inCw = sideIn === 0 || (sideIn === 2) === ((deIn & 1) === 0);
    const inCcw = sideIn === 0 || !inCw;
    const outCw = sideOut === 0 || (sideOut === 2) === ((deOut & 1) === 0);
    const outCcw = sideOut === 0 || !outCw;
    let best = Infinity;
    let bestFrom = 0;
    let bestSteps = 0;
    let bestDir = 0;
    for (let a = 0; a < 2; a++) {
      if (a === 0 ? !inCw : !inCcw) continue;
      const sa = a === 0 ? li : (li - 1 + d) % d;
      for (let b = 0; b < 2; b++) {
        if (b === 0 ? !outCw : !outCcw) continue;
        const sb = b === 0 ? lo : (lo - 1 + d) % d;
        // clockwise: cross legs sa + 1 .. sb
        const cwSteps = (sb - sa + d) % d;
        let c = 0;
        for (let k = 1; k <= cwSteps && c < best; k++) c += this._crossCost(node, a0, (sa + k) % d);
        if (c < best) {
          best = c;
          bestFrom = sa;
          bestSteps = cwSteps;
          bestDir = 1;
        }
        // counter-clockwise: cross legs sa, sa - 1, .. sb + 1
        const ccwSteps = (sa - sb + d) % d;
        c = 0;
        for (let k = 0; k < ccwSteps && c < best; k++) c += this._crossCost(node, a0, (sa - k + d) % d);
        if (c < best) {
          best = c;
          bestFrom = sa;
          bestSteps = ccwSteps;
          bestDir = -1;
        }
      }
    }
    _an.cost = best;
    if (!(best < Infinity) || best === 0) return;
    // name the carriageways that are crossed
    for (let k = 0; k < bestSteps; k++) {
      const leg = bestDir > 0 ? (bestFrom + 1 + k) % d : (bestFrom - k + d) % d;
      const o = g.adj[a0 + leg];
      const e = o >> 1;
      if (!((g.deFlags[2 * e] | g.deFlags[2 * e + 1]) & DE.DRIVE)) continue;
      const kind = this._crossKind(node, o);
      if (kind > _an.cross) _an.cross = kind;
      if (_an.key < 0) _an.key = o ^ 1;
      else if (_an.key2 < 0) _an.key2 = o ^ 1;
      if (g.edgeWidth[e] > _an.width) _an.width = g.edgeWidth[e];
    }
  }

  /** Kind of crossing over the leg `o` (a directed edge leaving `node`). */
  _crossKind(node, o) {
    const g = this.graph;
    if (this._leg && this._leg[o ^ 1] !== 255) return CROSS.SIGNAL;
    if (g.nodeFlags[node] & NODE.CROSSING) return CROSS.ZEBRA;
    return CROSS.FREE;
  }

  /** Cost of crossing leg `leg` of `node`: 0 for foot edges, Infinity-like where nobody should cross. */
  _crossCost(node, a0, leg) {
    const g = this.graph;
    const o = g.adj[a0 + leg];
    const e = o >> 1;
    if (!((g.deFlags[2 * e] | g.deFlags[2 * e + 1]) & DE.DRIVE)) return 0;
    const w = g.edgeWidth[e];
    if (this._leg && this._leg[o ^ 1] !== 255) return 9 + w * 0.2; // lights: the average wait
    if (g.nodeFlags[node] & NODE.CROSSING) return 6 + w * 0.2; // zebra
    if (g.edgeFlags[e] & EDGE.WALK) return 1 + w * 0.25; // a lane shared with cars
    if (g.classRank[g.edgeClass[e]] <= FREE_CROSS_MAX_RANK) return 12 + w; // a quiet street, anywhere
    return 400; // an avenue away from any crossing: only when there is no other way
  }
}

/**
 * How far along `u` (from the node) the line offset by `o` to its right stays inside the corridor of
 * half-width `c` around the leg with direction `l`: the walker has cleared that carriageway from there on.
 */
function clear(lx, lz, ux, uz, o, c) {
  const sn = lx * uz - lz * ux;
  const cs = lx * ux + lz * uz;
  if (Math.abs(sn) < 0.2) return 0;
  return sn > 0 ? (c - o * cs) / sn : (c + o * cs) / -sn;
}

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
    const zi = ring[i + 1];
    const zj = ring[j + 1];
    if (zi > z !== zj > z && x < ((ring[j] - ring[i]) * (z - zi)) / (zj - zi) + ring[i]) inside = !inside;
  }
  return inside;
}
