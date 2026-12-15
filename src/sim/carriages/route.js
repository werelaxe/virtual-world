/**
 * Where a carriage may drive, and its routes (life.md §5): any street of the historic centre that ordinary
 * traffic uses, **never Nevsky Prospekt**, no bus-only, private or gated ways, no motorways, no tunnels. A small
 * A* of its own on the street graph (`nav.streets`), because the shared router has no way to ban edges.
 *
 * ```js
 * const R = new CarriageRouter(nav.streets, nav.signals);
 * R.allowedDe(de);                               // may a carriage drive along this directed edge?
 * const de = R.snap(x, z, 80, hit);              // nearest allowed directed edge (or -1); hit.s, hit.dist
 * R.route(fromDe, toDe, path);                   // path.des[0 .. count - 1], path.length metres
 * ```
 * Pure (no three.js), allocation-free per query except when a path grows.
 */
import { EDGE, DE, CLASS_RANK } from '../nav/const.js';
import { MinHeap, createPath, reservePath } from '../nav/route.js';

/** Streets a carriage never takes, by name (life.md §5: "anywhere in the historic centre except Nevsky"). */
export const BANNED_NAMES = Object.freeze(['Невский проспект']);
/** Cruising speed used for the travel time, m/s (a trot of 3.3 and a walk at the junctions). */
const V_ROUTE = 2.8;

export class CarriageRouter {
  /**
   * @param {import('../nav/graph.js').NavGraph} graph `nav.streets`
   * @param {{data?: {deGroup?: Uint8Array}}|null} [signals] adds the average wait at the lights to the cost
   */
  constructor(graph, signals = null) {
    this.graph = graph;
    this.signals = signals;
    const E = graph.edgeCount;
    /** 1 for every edge a carriage may use (in a drivable direction). */
    this.allowed = new Uint8Array(E);
    const names = new Set(BANNED_NAMES);
    for (let e = 0; e < E; e++) {
      const f = graph.edgeFlags[e];
      if (f & (EDGE.PSV | EDGE.PRIVATE | EDGE.GATED | EDGE.TUNNEL)) continue;
      const k = graph.className(e);
      const rank = CLASS_RANK[k] || 0;
      if (rank < 2 || rank >= 8) continue; // no service ways or tracks; no trunk roads or motorways
      if (names.has(graph.nameOf(e))) continue;
      if (!(graph.deFlags[2 * e] & DE.DRIVE) && !(graph.deFlags[2 * e + 1] & DE.DRIVE)) continue;
      this.allowed[e] = 1;
    }
    const D = E * 2;
    this._g = new Float32Array(D);
    this._from = new Int32Array(D);
    this._seen = new Uint32Array(D);
    this._closed = new Uint32Array(D);
    this._id = 0;
    this._heap = new MinHeap(4096);
    this._q = new Int32Array(512);
    this.expanded = 0;
  }

  /** May a carriage drive along directed edge `de`? */
  allowedDe(de) {
    return de >= 0 && this.allowed[de >> 1] === 1 && (this.graph.deFlags[de] & DE.DRIVE) !== 0 && this.graph.deLanes[de] > 0;
  }

  /**
   * The allowed directed edge nearest to a point (either direction of its edge, whichever drives).
   * @param {number} x @param {number} z @param {number} r search radius, metres
   * @param {{s: number, dist: number, side: number}} [hit] receives metres along the edge, distance, side
   * @param {(e: number) => boolean} [filter] extra test on the edge
   * @returns {number} directed edge, -1 when none
   */
  snap(x, z, r, hit, filter) {
    const g = this.graph;
    const n = g.edgesInRadius(x, z, r, this._q, 1);
    let best = -1;
    let bestD = Infinity;
    let bestS = 0;
    const tmp = { edge: -1, dist: 0, x: 0, z: 0, s: 0, hx: 0, hz: 0, side: 0 };
    for (let i = 0; i < n; i++) {
      const e = this._q[i];
      if (!this.allowed[e] || (filter && !filter(e))) continue;
      const d = distToEdge(g, e, x, z, tmp);
      for (const de of [2 * e, 2 * e + 1]) {
        if (!this.allowedDe(de)) continue;
        // prefer the direction whose right kerb faces the point
        const right = de & 1 ? -tmp.side : tmp.side;
        const score = d + (right >= 0 ? 0 : 2);
        if (score < bestD) {
          bestD = score;
          best = de;
          bestS = de & 1 ? g.edgeLen[e] - tmp.s : tmp.s;
          if (hit) hit.dist = d;
        }
      }
    }
    if (hit) hit.s = bestS;
    return best;
  }

  /**
   * Quickest route for a carriage from one directed edge to another.
   * @param {number} fromDe @param {number} toDe
   * @param {import('../nav/route.js').NavPath} path filled in, `des[0] === fromDe`, `des[count - 1] === toDe`
   * @param {{maxExpand?: number, uturn?: boolean}} [opts] `uturn`: may turn round at a junction (default no;
   *   always at a dead end)
   * @returns {boolean}
   */
  route(fromDe, toDe, path, opts = {}) {
    const g = this.graph;
    path.count = 0;
    path.length = 0;
    path.cost = 0;
    if (!this.allowedDe(fromDe) || !this.allowedDe(toDe)) return false;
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
    const maxExpand = opts.maxExpand || 200000;
    const uturn = !!opts.uturn;
    const { edgeA, edgeB, edgeLen, nodeX, nodeZ, nodeAdj0, adj, deFlags } = g;
    const sig = this.signals && this.signals.data ? this.signals.data.deGroup : null;
    const target = toDe & 1 ? edgeB[toDe >> 1] : edgeA[toDe >> 1];
    const tx = nodeX[target];
    const tz = nodeZ[target];
    heap.clear();
    gs[fromDe] = 0;
    from[fromDe] = -1;
    seen[fromDe] = id;
    heap.push(0, fromDe);
    let found = fromDe === toDe;
    let expanded = 0;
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
      const wait = sig && sig[de] !== 255 ? 15 : 0;
      for (let p = a0; p < a1; p++) {
        const o = adj[p];
        if (closed[o] === id || !(deFlags[o] & DE.DRIVE) || !this.allowedDe(o)) continue;
        let c = cost + wait;
        if (o === (de ^ 1)) {
          let exits = 0;
          for (let q = a0; q < a1; q++) if (adj[q] !== o && this.allowedDe(adj[q])) exits++;
          if (exits > 0 && !uturn) continue;
          c += exits > 0 ? 60 : 25;
        } else {
          const t = g.turn(de, o);
          if (t < -0.6) c += 6;
          else if (t > 0.6) c += 2;
        }
        // big streets are allowed but not loved: a carriage keeps to the quieter ones where it can
        const rank = CLASS_RANK[g.className(o >> 1)] || 3;
        const busy = rank >= 7 ? 1.5 : rank >= 6 ? 1.2 : 1;
        c += (edgeLen[o >> 1] / V_ROUTE) * busy;
        if (seen[o] === id && gs[o] <= c) continue;
        seen[o] = id;
        gs[o] = c;
        from[o] = de;
        const end = o & 1 ? edgeA[o >> 1] : edgeB[o >> 1];
        const h = o === toDe ? 0 : Math.hypot(nodeX[end] - tx, nodeZ[end] - tz) / V_ROUTE;
        heap.push(c + h * 1.15, o);
      }
    }
    this.expanded = expanded;
    if (!found) return false;
    let n = 0;
    for (let de = toDe; de >= 0; de = from[de]) n++;
    reservePath(path, n);
    let k = n;
    let len = 0;
    for (let de = toDe; de >= 0; de = from[de]) {
      path.des[--k] = de;
      len += edgeLen[de >> 1];
    }
    path.count = n;
    path.length = len;
    path.cost = gs[toDe];
    return true;
  }

  /**
   * Append the route from the last edge of `path` to `toDe` (a loop of several legs).
   * @returns {boolean}
   */
  extend(path, toDe, tmp) {
    if (!path.count) return false;
    const last = path.des[path.count - 1];
    if (last === toDe) return true;
    if (!this.route(last, toDe, tmp)) return false;
    growPath(path, path.count + tmp.count);
    for (let i = 1; i < tmp.count; i++) path.des[path.count++] = tmp.des[i];
    path.length += tmp.length - this.graph.edgeLen[last >> 1];
    return true;
  }
}

/** Make room for `n` entries keeping the entries there are (`reservePath` does not keep them). */
function growPath(path, n) {
  if (path.des.length >= n) return;
  let cap = path.des.length || 64;
  while (cap < n) cap *= 2;
  const des = new Int32Array(cap);
  des.set(path.des.subarray(0, path.count));
  path.des = des;
  path.via = new Uint8Array(cap);
}

/** Distance from a point to an edge's polyline; fills `out.s` (metres from node a) and `out.side` (+ right). */
function distToEdge(g, e, x, z, out) {
  let best = Infinity;
  const vx = g.vx;
  const vz = g.vz;
  for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
    const ax = vx[v];
    const az = vz[v];
    const dx = vx[v + 1] - ax;
    const dz = vz[v + 1] - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) {
      best = d;
      const l = Math.sqrt(l2);
      out.s = g.vs[v] + l * t;
      out.side = l > 0 ? ((x - ax) * -dz + (z - az) * dx) / l : 0;
    }
  }
  return best;
}

export { createPath };
