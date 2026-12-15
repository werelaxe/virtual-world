/**
 * `Transit`: the bus, trolleybus and tram routes of `nav.vwz` in a form a vehicle can follow.
 *
 * A route is one direction of a line. It consists of *runs*: connected sequences of directed edges of its
 * graph (`'streets'` for buses and trolleybuses, `'tram'` for trams). Most routes have one run; a route that
 * leaves the city and comes back has several, and a vehicle jumps from the end of one to the start of the next.
 *
 * ```js
 * const t = ctx.world.nav.transit;
 * const r = t.routes[i];              // { index, id, type, ref, name, from, to, color, master, graph, runs, length, stop0, stopCount }
 * const run = r.runs[0];              // { des: Int32Array, cum: Float32Array, length, start }
 * t.locate(r, 0, 1234.5, pos);        // pos.index, pos.de, pos.s: where 1234.5 m along run 0 is
 * t.sample(r, 0, 1234.5, 0, p);       // p.x p.y p.z p.hx p.hz on the centre line of the edge
 * for (let k = r.stop0; k < r.stop0 + r.stopCount; k++) t.stopAlong[k];   // metres along run t.stopRun[k]
 * ```
 * `run.cum[k]` is the distance from the start of the run to the start of `run.des[k]` (one extra entry at the
 * end holds the length of the run). A vehicle that follows a run uses `graph.connect` between consecutive
 * edges like any other vehicle; `cum` ignores the small difference in length through junctions.
 */

/**
 * @typedef {Object} RoutePos
 * @property {number} index position in `run.des`
 * @property {number} de directed edge
 * @property {number} s metres along that edge
 */

const _pos = { index: 0, de: -1, s: 0 };

export class Transit {
  /**
   * @param {Object} data the `transit` part of `buildNav`
   * @param {{streets: import('./graph.js').NavGraph, tram: import('./graph.js').NavGraph}} graphs
   * @param {string[]} names string table of the file
   */
  constructor(data, graphs, names) {
    this.graphs = graphs;
    this.names = names;
    /**
     * Routes: `{ index, id, type: 'bus'|'trolleybus'|'tram', ref, name, from, to, color ('#rrggbb' or ''),
     * master (id shared by both directions of a line, 0 when untagged), graph: 'streets'|'tram',
     * runs: [{ des, cum, length, start }], length, stop0, stopCount }`.
     * @type {Array<Object>}
     */
    this.routes = data.routes;
    /** Per stop (all routes, in travel order within a route): index of its route. */
    this.stopRoute = data.stopRoute;
    /** Run of the route the stop lies on. */
    this.stopRun = data.stopRun;
    /** Index into `run.des` of the edge the stop lies on. */
    this.stopIndex = data.stopIndex;
    /** Metres along that edge in the direction of travel. */
    this.stopD = data.stopD;
    /** Metres along the run. */
    this.stopAlong = data.stopAlong;
    /** Index into the string table (`stopNameOf(k)` gives the text). */
    this.stopName = data.stopName;
    /** Where passengers wait (platform or pole), world x / z. */
    this.stopPX = data.stopPX;
    this.stopPZ = data.stopPZ;
    /** Where the vehicle stands: the point of the centre line of its edge, world x / z. */
    this.stopX = data.stopX;
    this.stopZ = data.stopZ;
    /** Number of stops. */
    this.stopCount = data.stopX.length;
    this._on = { streets: data.onStreets, tram: data.onTram };
  }

  /** The graph a route runs on. @returns {import('./graph.js').NavGraph} */
  graphOf(route) {
    return this.graphs[route.graph];
  }

  /** Name of stop `k`. */
  stopNameOf(k) {
    return this.names[this.stopName[k]] || '';
  }

  /**
   * Where a distance along a run is.
   * @param {Object} route @param {number} run run index @param {number} s metres from the start of the run
   * @param {RoutePos} out
   * @returns {RoutePos} `out` (`out.de` is -1 for a run that does not exist)
   */
  locate(route, run, s, out) {
    const r = route.runs[run];
    if (!r) {
      out.de = -1;
      out.index = 0;
      out.s = 0;
      return out;
    }
    const cum = r.cum;
    const n = r.des.length;
    if (s < 0) s = 0;
    else if (s > r.length) s = r.length;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid - 1;
    }
    out.index = lo;
    out.de = r.des[lo];
    out.s = s - cum[lo];
    return out;
  }

  /**
   * Position and heading at a distance along a run.
   * @param {Object} route @param {number} run @param {number} s
   * @param {number} offset metres right of the centre line of the edge
   * @param {import('./graph.js').NavSample} out
   * @param {0|1|2} [mode] heights as in `NavGraph.sample`
   */
  sample(route, run, s, offset, out, mode = 1) {
    this.locate(route, run, s, _pos);
    if (_pos.de < 0) return out;
    return this.graphs[route.graph].sample(_pos.de, _pos.s, offset, out, mode);
  }

  /**
   * The first stop of a route at or after a distance along a run.
   * @param {Object} route @param {number} run @param {number} s
   * @returns {number} stop index, -1 when there is none left on this run
   */
  nextStop(route, run, s) {
    for (let k = route.stop0, end = route.stop0 + route.stopCount; k < end; k++) {
      if (this.stopRun[k] === run && this.stopAlong[k] >= s) return k;
    }
    return -1;
  }

  /**
   * The routes that pass an edge.
   * @param {'streets'|'tram'} graph @param {number} edge
   * @param {Int32Array} out receives `routeIndex * 2 + dir` (dir 1 = the route travels the edge b -> a)
   * @returns {number} how many were written
   */
  routesOnEdge(graph, edge, out) {
    const on = this._on[graph];
    if (!on) return 0;
    let n = 0;
    for (let q = on.start[edge]; q < on.start[edge + 1] && n < out.length; q++) out[n++] = on.items[q];
    return n;
  }

  /** Number of routes that pass an edge. */
  routeCountOnEdge(graph, edge) {
    const on = this._on[graph];
    return on ? on.start[edge + 1] - on.start[edge] : 0;
  }

  /**
   * Stops whose waiting place is within `r` metres of a point (every route has its own stop entries, so one
   * physical stop appears once per route that serves it).
   * @param {number} x world @param {number} z world @param {number} r metres
   * @param {Int32Array} out receives stop indices
   * @returns {number} how many were written
   */
  stopsNear(x, z, r, out) {
    const px = this.stopPX;
    const pz = this.stopPZ;
    const r2 = r * r;
    let n = 0;
    for (let k = 0; k < px.length && n < out.length; k++) {
      const dx = px[k] - x;
      const dz = pz[k] - z;
      if (dx * dx + dz * dz <= r2) out[n++] = k;
    }
    return n;
  }
}
