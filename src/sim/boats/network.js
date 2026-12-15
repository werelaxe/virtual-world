/**
 * The navigable water for boats (DOM-free, no three.js): a small graph copied from the water graph of `nav.vwz`
 * (`ctx.world.nav.water`, or the GraphData of nav/build.js), the bridges over it, and the *routes* boats
 * follow.
 *
 * ```js
 * const net = new WaterNet(nav.water, { waterLevel: -2.6, curb: 0.15 });
 * net.addBridges(records);                      // BridgeRecord[] from the `boats.bridges` worker task
 * const route = net.buildRoute(waypoints, { closed: true, lane: laneFn });   // or null
 * route.sample(s, delta, out);                  // world x, z, heading at s, delta metres right of the lane
 * route.crossings;                              // bridges on the way, with their clearance profiles
 * passInterval(crossing, vesselClass);         // lateral offsets where a vessel fits under the bridge
 * ```
 *
 * ## Geometry
 *
 * World frame (+X east, +Z south). Planar data (e, n) maps to (x, z) = (e, -n). A route is one polyline,
 * resampled every `step` metres, smoothed round the junctions, and offset from the centre lines of the water
 * to the *lane* a boat keeps (to the right of its direction of travel, life.md 8.4). A boat on a route has a
 * position `s` along it and a lateral offset `delta` from the lane line (positive to the right); bridges,
 * passing and mooring move `delta`, never the lane line.
 *
 * ## Clearance (life.md 8.4)
 *
 * Under a bridge the free height above still water at a planar point is
 * `curbHeight + deck(t) - th - waterLevel` with `deck(t) = rise * smoothstep(0, ramp, min(t, 1 - t))` and `t`
 * the projection of the point on the axis divided by `L` (docs/data-format.md, BridgePiece). For every
 * crossing a route stores that clearance as a function of `delta`, already the lowest over the width of the
 * deck the boat passes under; `passInterval` turns it into the band of offsets where a vessel of a given
 * height and top width keeps `margin` (0.3 m) under the deck.
 */

/** Spare height a boat must keep under a bridge, metres (life.md 8.4). */
export const BRIDGE_MARGIN = 0.3;
/** Step of the clearance profile across a crossing, metres. */
const PROFILE_STEP = 0.25;

/**
 * @typedef {Object} BridgeRecord the shared fields of a BridgePiece (docs/data-format.md)
 * @property {number} id @property {string} [n] name @property {string} [k] road | rail | foot
 * @property {ArrayLike<number>} ax axis in absolute planar metres `[e0, n0, e1, n1, ...]`
 * @property {number} L @property {number} rise @property {number} ramp @property {number} th
 * @property {number} [hw] half the width of the deck, metres (default 8)
 */

/**
 * @typedef {Object} Crossing a bridge on a route
 * @property {number} s metres along the route where the lane line passes under the axis
 * @property {number} bridge bridge id
 * @property {string} name bridge name ('' when unnamed)
 * @property {number} reach metres along the route on either side of `s` that are under the deck
 * @property {number} d0 `delta` of the first profile sample
 * @property {Float32Array} clr clearance above still water at `delta = d0 + i * PROFILE_STEP`, metres
 * @property {number} lo @property {number} hi the band of `delta` that is over water here
 * @property {Map<string, number[]>} cache pass intervals per vessel class key
 */

/** @typedef {{x: number, z: number, hx: number, hz: number, i: number}} RouteSample */

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Deck surface height (above curb) at a distance along a bridge axis. */
function deckRise(b, s) {
  if (!(b.L > 0)) return 0;
  let t = s / b.L;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ramp = b.ramp > 0 ? b.ramp : 0.5;
  return b.rise * smooth01(Math.min(t, 1 - t) / ramp);
}

/** Distance along a flat polyline (`[x0, z0, ...]`) of its point nearest to (x, z). */
function projectOn(pl, x, z) {
  let best = Infinity;
  let acc = 0;
  let sBest = 0;
  for (let i = 2; i < pl.length; i += 2) {
    const ax = pl[i - 2];
    const az = pl[i - 1];
    const dx = pl[i] - ax;
    const dz = pl[i + 1] - az;
    const l2 = dx * dx + dz * dz;
    const len = Math.sqrt(l2);
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - x;
    const qz = az + dz * t - z;
    const d2 = qx * qx + qz * qz;
    if (d2 < best) {
      best = d2;
      sBest = acc + len * t;
    }
    acc += len;
  }
  return sBest;
}

/** Intersection of segments p0p1 and q0q1: parameters along both, or null. */
function segHit(p0x, p0z, p1x, p1z, q0x, q0z, q1x, q1z) {
  const rx = p1x - p0x;
  const rz = p1z - p0z;
  const sx = q1x - q0x;
  const sz = q1z - q0z;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((q0x - p0x) * sz - (q0z - p0z) * sx) / den;
  const u = ((q0x - p0x) * rz - (q0z - p0z) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u };
}

/* ------------------------------------------------------------------------------------------------ graph */

export class WaterNet {
  /**
   * @param {Object} g the water NavGraph (or its GraphData): `nodeCount, edgeCount, nodeX, nodeZ, nodeFlags,
   *   edgeA, edgeB, edgeClass, edgeName, edgeWidth, edgeNarrow, edgeLen, edgeV0, vx, vz`, plus `names` and
   *   `classes`
   * @param {{waterLevel?: number, curb?: number, names?: string[]}} [opts]
   */
  constructor(g, opts = {}) {
    this.waterLevel = opts.waterLevel !== undefined ? opts.waterLevel : -2.6;
    this.curb = opts.curb !== undefined ? opts.curb : 0.15;
    const names = opts.names || g.names || [''];
    const classes = g.classes || ['river', 'canal'];
    /** @type {{x: number, z: number, border: boolean, adj: number[]}[]} */
    this.nodes = [];
    for (let i = 0; i < g.nodeCount; i++) {
      this.nodes.push({ x: g.nodeX[i], z: g.nodeZ[i], border: !!(g.nodeFlags[i] & 32), adj: [] });
    }
    /**
     * @type {{a: number, b: number, name: string, cls: string, w: number, wn: number, pts: Float64Array,
     *   cum: Float64Array, len: number, connector: boolean}[]}
     */
    this.edges = [];
    for (let e = 0; e < g.edgeCount; e++) {
      const v0 = g.edgeV0[e];
      const v1 = g.edgeV0[e + 1];
      const pts = new Float64Array((v1 - v0) * 2);
      for (let v = v0; v < v1; v++) {
        pts[(v - v0) * 2] = g.vx[v];
        pts[(v - v0) * 2 + 1] = g.vz[v];
      }
      this._addEdge(g.edgeA[e], g.edgeB[e], pts, names[g.edgeName[e]] || '', classes[g.edgeClass[e]] || 'river', g.edgeWidth[e], g.edgeNarrow[e], false);
    }
    /** @type {Map<number, BridgeRecord & {axw: Float64Array}>} */
    this.bridges = new Map();
    /** Increases whenever bridges are added (routes compare it to know their crossings are stale). */
    this.version = 0;
    this.connectors = this._addConnectors();
  }

  _addEdge(a, b, pts, name, cls, w, wn, connector) {
    const n = pts.length / 2;
    const cum = new Float64Array(n);
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
    const e = this.edges.length;
    this.edges.push({ a, b, name, cls, w, wn, pts, cum, len: cum[n - 1], connector });
    this.nodes[a].adj.push(e);
    if (b !== a) this.nodes[b].adj.push(e);
    return e;
  }

  /**
   * Usable width of an edge for a boat: the narrowest width where it is plausible, else the median (the
   * narrowest width of the data is a single sample, and on the wide rivers it is often a pier or an island).
   */
  width(e) {
    const E = this.edges[e];
    return E.wn >= 0.6 * E.w ? E.wn : E.w;
  }

  /** True when boats may use an edge at all: it runs over water at least 9 m wide with no choke below 4 m. */
  navigable(e) {
    const E = this.edges[e];
    return E.w >= 9 && (E.wn <= 0.01 || E.wn >= 4);
  }

  /**
   * Canals that end at the bank of a wide river without reaching its centre line (the Winter Canal at the
   * Neva): split the river edge at the foot of the perpendicular and add a straight connector.
   * @returns {number} connectors added
   */
  _addConnectors() {
    let added = 0;
    const nodeCount = this.nodes.length;
    for (let v = 0; v < nodeCount; v++) {
      const node = this.nodes[v];
      if (node.border || node.adj.length !== 1) continue;
      const e0 = node.adj[0];
      const E0 = this.edges[e0];
      if (E0.w <= 0) continue;
      let best = null;
      for (let e = 0; e < this.edges.length; e++) {
        if (e === e0) continue;
        const E = this.edges[e];
        if (E.w < 80 || E.connector) continue;
        const hit = this.project(e, node.x, node.z);
        if (hit.d > E.w * 0.75 + 60) continue;
        if (!best || hit.d < best.d) best = { e, ...hit };
      }
      if (!best || best.d < 5) continue;
      const E = this.edges[best.e];
      // keep the split away from the ends of the river edge: snap to a node when close
      let mid;
      if (best.s < 15) mid = E.a;
      else if (best.s > E.len - 15) mid = E.b;
      else mid = this._split(best.e, best.s);
      const m = this.nodes[mid];
      const pts = new Float64Array([m.x, m.z, node.x, node.z]);
      // the connector runs over open river: wide enough for two boats to pass (the lanes narrow down to the
      // canal's own gradually, routes.js limits how fast a lane may change)
      this._addEdge(mid, v, pts, E0.name, E0.cls, Math.max(E0.w, Math.min(40, E.w * 0.5)), E0.wn, true);
      added++;
    }
    return added;
  }

  /** Split edge `e` at `s` (metres from a): it keeps a .. new node, a new edge runs new node .. b. */
  _split(e, s) {
    const E = this.edges[e];
    const p = this.pointAt(e, s);
    const id = this.nodes.length;
    this.nodes.push({ x: p.x, z: p.z, border: false, adj: [] });
    const first = [];
    const second = [p.x, p.z];
    const n = E.pts.length / 2;
    for (let i = 0; i < n; i++) {
      if (E.cum[i] < s - 1e-6) first.push(E.pts[2 * i], E.pts[2 * i + 1]);
      else if (E.cum[i] > s + 1e-6) second.push(E.pts[2 * i], E.pts[2 * i + 1]);
    }
    first.push(p.x, p.z);
    const b = E.b;
    // the old edge becomes the first half
    const nb = this.nodes[b].adj;
    nb.splice(nb.indexOf(e), 1);
    const pts1 = Float64Array.from(first);
    const cum1 = new Float64Array(pts1.length / 2);
    for (let i = 1; i < cum1.length; i++) cum1[i] = cum1[i - 1] + Math.hypot(pts1[2 * i] - pts1[2 * i - 2], pts1[2 * i + 1] - pts1[2 * i - 1]);
    E.pts = pts1;
    E.cum = cum1;
    E.len = cum1[cum1.length - 1];
    E.b = id;
    this.nodes[id].adj.push(e);
    this._addEdge(id, b, Float64Array.from(second), E.name, E.cls, E.w, E.wn, false);
    return id;
  }

  /** Point at `s` metres from node a along edge `e` (clamped). */
  pointAt(e, s, out = { x: 0, z: 0, hx: 1, hz: 0 }) {
    const E = this.edges[e];
    const n = E.pts.length / 2;
    if (s <= 0) s = 0;
    if (s >= E.len) s = E.len;
    let i = 0;
    while (i < n - 2 && E.cum[i + 1] < s) i++;
    const l = E.cum[i + 1] - E.cum[i];
    const t = l > 0 ? (s - E.cum[i]) / l : 0;
    const ax = E.pts[2 * i];
    const az = E.pts[2 * i + 1];
    const dx = E.pts[2 * i + 2] - ax;
    const dz = E.pts[2 * i + 3] - az;
    out.x = ax + dx * t;
    out.z = az + dz * t;
    out.hx = l > 0 ? dx / l : 1;
    out.hz = l > 0 ? dz / l : 0;
    return out;
  }

  /** Nearest point of edge `e` to (x, z): `{s, d, side}` (side > 0: right of a -> b). */
  project(e, x, z) {
    const E = this.edges[e];
    let best = Infinity;
    let sBest = 0;
    let side = 0;
    for (let i = 2; i < E.pts.length; i += 2) {
      const ax = E.pts[i - 2];
      const az = E.pts[i - 1];
      const dx = E.pts[i] - ax;
      const dz = E.pts[i + 1] - az;
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + dx * t;
      const qz = az + dz * t;
      const d = Math.hypot(qx - x, qz - z);
      if (d < best) {
        best = d;
        sBest = E.cum[i / 2 - 1] + Math.sqrt(l2) * t;
        const l = Math.sqrt(l2);
        side = l > 0 ? ((x - ax) * -dz + (z - az) * dx) / l : 0;
      }
    }
    return { s: sBest, d: best, side };
  }

  /**
   * Nearest edge to a point.
   * @param {number} x @param {number} z @param {number} [maxDist]
   * @param {(e: number) => boolean} [accept]
   * @returns {{e: number, s: number, d: number, side: number}|null}
   */
  nearest(x, z, maxDist = Infinity, accept = null) {
    let best = null;
    for (let e = 0; e < this.edges.length; e++) {
      if (accept && !accept(e)) continue;
      const h = this.project(e, x, z);
      if (h.d <= maxDist && (!best || h.d < best.d)) best = { e, ...h };
    }
    return best;
  }

  /**
   * Shortest path between two nodes over edges `ok(e)` accepts.
   * @returns {{edges: number[], dirs: number[], len: number}|null} dir 0 = a -> b
   */
  path(from, to, ok) {
    if (from === to) return { edges: [], dirs: [], len: 0 };
    const N = this.nodes.length;
    const dist = new Float64Array(N).fill(Infinity);
    const prevE = new Int32Array(N).fill(-1);
    const done = new Uint8Array(N);
    dist[from] = 0;
    for (;;) {
      let u = -1;
      let du = Infinity;
      for (let i = 0; i < N; i++) if (!done[i] && dist[i] < du) (du = dist[i]), (u = i);
      if (u < 0) return null;
      if (u === to) break;
      done[u] = 1;
      for (const e of this.nodes[u].adj) {
        if (ok && !ok(e)) continue;
        const E = this.edges[e];
        const v = E.a === u ? E.b : E.a;
        const d = du + E.len;
        if (d < dist[v]) {
          dist[v] = d;
          prevE[v] = e;
        }
      }
    }
    const edges = [];
    const dirs = [];
    for (let v = to; v !== from; ) {
      const e = prevE[v];
      const E = this.edges[e];
      const u = E.a === v ? E.b : E.a;
      edges.push(e);
      dirs.push(E.a === u ? 0 : 1);
      v = u;
    }
    edges.reverse();
    dirs.reverse();
    return { edges, dirs, len: dist[to] };
  }

  /* -------------------------------------------------------------------------------------------- bridges */

  /**
   * Add bridges (repeated ids are ignored). Only bridges that lie over water matter; the others cost nothing.
   * @param {BridgeRecord[]} list
   * @returns {number} how many were new
   */
  addBridges(list) {
    let n = 0;
    for (const b of list || []) {
      if (!b || !(b.id > 0) || this.bridges.has(b.id) || !b.ax || b.ax.length < 4) continue;
      const axw = new Float64Array(b.ax.length);
      for (let i = 0; i < b.ax.length; i += 2) {
        axw[i] = b.ax[i];
        axw[i + 1] = -b.ax[i + 1];
      }
      let L = b.L;
      if (!(L > 0)) {
        L = 0;
        for (let i = 2; i < axw.length; i += 2) L += Math.hypot(axw[i] - axw[i - 2], axw[i + 1] - axw[i - 1]);
      }
      this.bridges.set(b.id, { ...b, L, ramp: b.ramp > 0 ? b.ramp : 0.5, hw: b.hw > 0 ? b.hw : 8, axw });
      n++;
    }
    if (n) this.version++;
    return n;
  }

  /**
   * Free height above still water under a bridge at a world point (Infinity when the point is off its
   * axis ends by more than the deck width).
   */
  clearanceAt(bridgeId, x, z) {
    const b = this.bridges.get(bridgeId);
    if (!b) return Infinity;
    const s = projectOn(b.axw, x, z);
    return this.curb + deckRise(b, s) - b.th - this.waterLevel;
  }

  /* --------------------------------------------------------------------------------------------- routes */

  /**
   * Build a route through waypoints.
   * @param {{x: number, z: number, turn?: boolean}[]} points world positions on the water; `turn`: the route
   *   turns round here (wide water only)
   * @param {Object} opts
   * @param {boolean} [opts.closed] a loop back to the first point
   * @param {(e: number) => boolean} [opts.ok] edges the route may use
   * @param {(e: number, width: number) => number} [opts.lane] lane offset (metres right of the centre line)
   *   on an edge; default a quarter of the width, at most 60 m
   * @param {number} [opts.step] resampling step, metres (default 2)
   * @param {string} [opts.id]
   * @returns {Route|null} null when some leg has no path
   */
  buildRoute(points, opts = {}) {
    const legs = this.plan(points, opts);
    if (!legs) return null;
    return new Route(this, legs, opts);
  }

  /**
   * The spans of edges a route through the waypoints runs along: `[{e, dir, s0, s1, turnAfter}]`, `s0 -> s1`
   * in the direction of travel measured from node a. Directions at the waypoints are chosen for the shortest
   * total length.
   */
  plan(points, opts = {}) {
    const ok = opts.ok || null;
    const closed = !!opts.closed;
    const P = points.length;
    if (P < 2) return null;
    const snaps = points.map((p) => this.nearest(p.x, p.z, 400, ok ? (e) => ok(e) : null));
    if (snaps.some((s) => !s)) return null;
    const pairs = closed ? P : P - 1;
    // cost of a leg from waypoint i in direction di to waypoint j entering in direction dj
    const leg = (i, di, j, dj) => {
      const A = snaps[i];
      const B = snaps[j];
      const EA = this.edges[A.e];
      const EB = this.edges[B.e];
      if (A.e === B.e && di === dj && (di === 0 ? B.s > A.s : B.s < A.s)) {
        return { len: Math.abs(B.s - A.s), spans: [{ e: A.e, dir: di, s0: A.s, s1: B.s }] };
      }
      const exitNode = di === 0 ? EA.b : EA.a;
      const enterNode = dj === 0 ? EB.a : EB.b;
      const first = { e: A.e, dir: di, s0: A.s, s1: di === 0 ? EA.len : 0 };
      const last = { e: B.e, dir: dj, s0: dj === 0 ? 0 : EB.len, s1: B.s };
      const p = this.path(exitNode, enterNode, (e) => e !== A.e && e !== B.e && (!ok || ok(e)));
      if (!p) return null;
      const spans = [first];
      for (let k = 0; k < p.edges.length; k++) {
        const E = this.edges[p.edges[k]];
        spans.push({ e: p.edges[k], dir: p.dirs[k], s0: p.dirs[k] === 0 ? 0 : E.len, s1: p.dirs[k] === 0 ? E.len : 0 });
      }
      spans.push(last);
      return { len: Math.abs(first.s1 - first.s0) + p.len + Math.abs(last.s1 - last.s0), spans };
    };
    // dynamic programming over the direction at each waypoint (out direction; a turn point flips it)
    const outDir = (i, d) => (points[i].turn ? 1 - d : d);
    let best = null;
    for (let d0 = 0; d0 < 2; d0++) {
      // cost[d] = best cost so far arriving at waypoint i in direction d
      let cost = [Infinity, Infinity];
      let back = [];
      cost[d0] = 0;
      const hist = [];
      for (let i = 0; i < pairs; i++) {
        const j = (i + 1) % P;
        const next = [Infinity, Infinity];
        const from = [null, null];
        for (let da = 0; da < 2; da++) {
          if (!(cost[da] < Infinity)) continue;
          const dOut = outDir(i, da);
          for (let db = 0; db < 2; db++) {
            if (closed && j === 0 && db !== d0) continue;
            const l = leg(i, dOut, j, db);
            if (!l) continue;
            const c = cost[da] + l.len;
            if (c < next[db]) {
              next[db] = c;
              from[db] = { da, l };
            }
          }
        }
        hist.push(from);
        cost = next;
      }
      for (let d = 0; d < 2; d++) {
        if (!(cost[d] < Infinity)) continue;
        if (best && best.cost <= cost[d]) continue;
        // walk back
        const legs = [];
        let dd = d;
        for (let i = hist.length - 1; i >= 0; i--) {
          const f = hist[i][dd];
          legs.push(f.l);
          dd = f.da;
        }
        if (dd !== d0) continue;
        legs.reverse();
        best = { cost: cost[d], legs };
      }
      back = null;
    }
    if (!best) return null;
    const spans = [];
    for (let i = 0; i < best.legs.length; i++) {
      for (const sp of best.legs[i].spans) {
        if (Math.abs(sp.s1 - sp.s0) < 1e-6 && spans.length) continue;
        spans.push({ ...sp, turnAfter: false });
      }
      // the waypoint at the end of leg i is waypoint i + 1
      const wp = points[(i + 1) % P];
      if (wp.turn && spans.length) spans[spans.length - 1].turnAfter = true;
    }
    return spans;
  }
}

/* ------------------------------------------------------------------------------------------------ route */

/** Chaikin corner cutting of a flat polyline (closed or open), `iterations` times. */
function chaikin(xs, zs, closed, iterations) {
  let X = xs;
  let Z = zs;
  for (let it = 0; it < iterations; it++) {
    const n = X.length;
    const nx = [];
    const nz = [];
    if (!closed) {
      nx.push(X[0]);
      nz.push(Z[0]);
    }
    const m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % n;
      nx.push(0.75 * X[i] + 0.25 * X[j], 0.25 * X[i] + 0.75 * X[j]);
      nz.push(0.75 * Z[i] + 0.25 * Z[j], 0.25 * Z[i] + 0.75 * Z[j]);
    }
    if (!closed) {
      nx.push(X[n - 1]);
      nz.push(Z[n - 1]);
    }
    X = nx;
    Z = nz;
  }
  return [X, Z];
}

/**
 * Moving average of a polyline over +-r metres (triangular weights), r = half / 2 (at least min(8, 1.2 half),
 * at most 14) per point.
 * Straight runs stay as they are; corners get a radius of the order of r.
 * @param {ArrayLike<number>} xs @param {ArrayLike<number>} zs @param {ArrayLike<number>} half
 * @param {boolean} closed @param {number} passes
 * @returns {[Float64Array, Float64Array]}
 */
export function roundCorners(xs, zs, half, closed, passes) {
  const n = xs.length;
  let X = Float64Array.from(xs);
  let Z = Float64Array.from(zs);
  if (n < 3) return [X, Z];
  for (let p = 0; p < passes; p++) {
    const seg = new Float64Array(n); // seg[i]: length from i - 1 to i
    for (let i = 0; i < n; i++) {
      const a = i === 0 ? (closed ? n - 1 : 0) : i - 1;
      seg[i] = Math.hypot(X[i] - X[a], Z[i] - Z[a]);
    }
    const NX = new Float64Array(n);
    const NZ = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      if (!closed && (k === 0 || k === n - 1)) {
        NX[k] = X[k];
        NZ[k] = Z[k];
        continue;
      }
      const r = Math.min(14, Math.max(2, half[k] * 0.5, Math.min(8, half[k] * 1.2)));
      // weights by arc length, so that a cluster of points at a junction does not pin the corner
      const len = (j) => 0.5 * (seg[j] + (closed || j + 1 < n ? seg[(j + 1) % n] : 0)) + 1e-3;
      let sw = len(k);
      let sx = X[k] * sw;
      let sz = Z[k] * sw;
      for (const dir of [-1, 1]) {
        let d = 0;
        let j = k;
        for (let c = 0; c < n; c++) {
          const step = dir < 0 ? seg[j] : seg[(j + 1) % n];
          j += dir;
          if (closed) j = (j + n) % n;
          else if (j < 0 || j >= n) break;
          d += step;
          if (d >= r) break;
          const w = (1 - d / r) * len(j);
          sw += w;
          sx += X[j] * w;
          sz += Z[j] * w;
        }
      }
      NX[k] = sx / sw;
      NZ[k] = sz / sw;
    }
    X = NX;
    Z = NZ;
  }
  return [X, Z];
}

/**
 * A route: one smoothed polyline along the lane boats keep, resampled every `step` metres.
 * Arrays per point `i` (at `s = i * step`): `x, z` the lane line, `lane` offset of the lane from the centre
 * line (right of travel), `half` half the width of the water there, `edge`, `curv` signed curvature.
 */
export class Route {
  /**
   * @param {WaterNet} net
   * @param {{e: number, dir: number, s0: number, s1: number, turnAfter?: boolean}[]} spans
   * @param {Object} [opts] see `WaterNet.buildRoute`
   */
  constructor(net, spans, opts = {}) {
    this.net = net;
    this.id = opts.id || '';
    this.closed = !!opts.closed;
    this.spans = spans;
    const step = (this.step = opts.step > 0 ? opts.step : 2);
    const laneFn = opts.lane || ((e, w) => Math.min(60, w * 0.25));

    // 1. the centre line with per-point attributes, densified to a spacing that follows the width
    const X = [];
    const Z = [];
    const W = [];
    const EI = [];
    const LN = [];
    const push = (x, z, e) => {
      const n = X.length;
      if (n && Math.hypot(x - X[n - 1], z - Z[n - 1]) < 0.05) return;
      X.push(x);
      Z.push(z);
      W.push(Math.max(4, net.width(e)));
      EI.push(e);
      LN.push(laneFn(e, Math.max(4, net.width(e))));
    };
    const tmp = { x: 0, z: 0, hx: 1, hz: 0 };
    for (let k = 0; k < spans.length; k++) {
      const sp = spans[k];
      const E = net.edges[sp.e];
      const w = Math.max(4, net.width(sp.e));
      const spacing = Math.min(40, Math.max(4, w * 0.45));
      const len = Math.abs(sp.s1 - sp.s0);
      const dirSign = sp.s1 >= sp.s0 ? 1 : -1;
      // the polyline vertices inside the span, plus intermediate points every `spacing`
      const marks = [0];
      for (let i = 1; i < E.cum.length - 1; i++) {
        const d = (E.cum[i] - sp.s0) * dirSign;
        if (d > 0 && d < len) marks.push(d);
      }
      marks.push(len);
      marks.sort((a, b) => a - b);
      for (let q = 0; q < marks.length; q++) {
        const a = marks[q];
        const b = q + 1 < marks.length ? marks[q + 1] : a;
        const n = Math.max(1, Math.ceil((b - a) / spacing));
        for (let t = 0; t < (q + 1 < marks.length ? n : 1); t++) {
          const d = a + ((b - a) * t) / n;
          net.pointAt(sp.e, sp.s0 + d * dirSign, tmp);
          push(tmp.x, tmp.z, sp.e);
        }
      }
      if (sp.turnAfter) {
        // turn round: a half circle of the lane's radius, centred on the centre line
        const n = X.length;
        const hx = X[n - 1] - X[Math.max(0, n - 2)];
        const hz = Z[n - 1] - Z[Math.max(0, n - 2)];
        const l = Math.hypot(hx, hz) || 1;
        const ux = hx / l;
        const uz = hz / l;
        const r = Math.max(6, laneFn(sp.e, w));
        const cx = X[n - 1];
        const cz = Z[n - 1];
        // turn to the left (towards the other lane, across the centre line): from +r right to -r right
        // of the current heading, through a point ahead; marked with lane 0 so the offset is not applied
        const m = Math.max(8, Math.ceil((Math.PI * r) / Math.max(3, spacing * 0.5)));
        for (let i = 1; i < m; i++) {
          const a = (Math.PI * i) / m;
          // position relative to the centre point: right vector (-uz, ux)
          const rx = Math.cos(a) * r;
          const fwd = Math.sin(a) * r;
          X.push(cx + -uz * rx + ux * fwd);
          Z.push(cz + ux * rx + uz * fwd);
          W.push(w);
          EI.push(sp.e);
          LN.push(NaN); // already on the lane
        }
      }
    }
    if (this.closed && X.length > 2 && Math.hypot(X[0] - X[X.length - 1], Z[0] - Z[X.length - 1]) < 0.5) {
      X.pop();
      Z.pop();
      W.pop();
      EI.pop();
      LN.pop();
    }

    // 2. lane offsets: limited in rate of change (no lateral jumps where the water narrows) and never more
    //    than the narrower of the neighbours allows
    let n0 = X.length;
    const seg = new Float64Array(n0);
    for (let i = 1; i < n0; i++) seg[i] = Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]);
    const lane = new Float64Array(n0);
    for (let i = 0; i < n0; i++) lane[i] = Number.isNaN(LN[i]) ? NaN : LN[i];
    const SLOPE = 0.35;
    const lim = (a, b, ds) => (Number.isNaN(a) || Number.isNaN(b) ? a : Math.min(a, b + SLOPE * ds));
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < n0; i++) lane[i] = lim(lane[i], lane[i - 1], seg[i]);
      for (let i = n0 - 2; i >= 0; i--) lane[i] = lim(lane[i], lane[i + 1], seg[i + 1]);
    }

    // 3. offset the raw centre line by the lane (normals averaged over the neighbouring segments; the turn
    //    points are on the lane already), then smooth the lane line, carrying the attributes along
    const RX = new Array(n0);
    const RZ = new Array(n0);
    for (let i = 0; i < n0; i++) {
      if (Number.isNaN(lane[i])) {
        RX[i] = X[i];
        RZ[i] = Z[i];
        continue;
      }
      const a = this.closed ? (i - 1 + n0) % n0 : Math.max(0, i - 1);
      const b = this.closed ? (i + 1) % n0 : Math.min(n0 - 1, i + 1);
      let tx = 0;
      let tz = 0;
      if (a !== i) {
        const l = Math.hypot(X[i] - X[a], Z[i] - Z[a]) || 1;
        tx += (X[i] - X[a]) / l;
        tz += (Z[i] - Z[a]) / l;
      }
      if (b !== i) {
        const l = Math.hypot(X[b] - X[i], Z[b] - Z[i]) || 1;
        tx += (X[b] - X[i]) / l;
        tz += (Z[b] - Z[i]) / l;
      }
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      RX[i] = X[i] + -tz * lane[i];
      RZ[i] = Z[i] + tx * lane[i];
    }
    // inside a bend tighter than the lane offset the offset line folds back on itself (a swallowtail):
    // drop the points that run backwards against the centre line
    {
      const keep = [];
      for (let i = 0; i < n0; i++) {
        if (keep.length && !Number.isNaN(lane[i])) {
          const j = keep[keep.length - 1];
          const dot = (RX[i] - RX[j]) * (X[i] - X[j]) + (RZ[i] - RZ[j]) * (Z[i] - Z[j]);
          if (dot <= 0) continue;
        }
        keep.push(i);
      }
      if (keep.length < n0 && keep.length > 2) {
        for (const A of [X, Z, W, EI, RX, RZ]) {
          for (let k = 0; k < keep.length; k++) A[k] = A[keep[k]];
          A.length = keep.length;
        }
        const l2 = Float64Array.from(keep, (i) => lane[i]);
        lane.set(l2);
        n0 = keep.length;
      }
    }
    const iters = 3;
    const [LXa, LZa] = chaikin(RX, RZ, this.closed, iters);
    const srcIndex = (k) => {
      // after `iters` rounds every source point maps to 2^iters points (open lines keep the ends)
      const f = 1 << iters;
      let i = this.closed ? Math.floor(k / f + 0.5) % n0 : Math.min(n0 - 1, Math.max(0, Math.round((k - 1) / f)));
      if (i < 0) i = 0;
      return i;
    };
    const n1 = LXa.length;
    const lane1 = new Float64Array(n1);
    const half1 = new Float64Array(n1);
    const edge1 = new Int32Array(n1);
    for (let k = 0; k < n1; k++) {
      const i = srcIndex(k);
      // a turn point has no lane of its own: it sweeps across the water, take the edge's lane magnitude
      // with the sign of the side it is on (unknown here): 0 keeps the bounds symmetric about it
      lane1[k] = Number.isNaN(lane[i]) ? 0 : lane[i];
      half1[k] = W[i] * 0.5;
      edge1[k] = EI[i];
    }
    // round the corners the junctions leave (a boat turns on a radius, it does not pivot): a moving average
    // over a few metres, wider on wider water
    const [LX, LZ] = roundCorners(LXa, LZa, half1, this.closed, 3);

    // 4. resample uniformly
    const cum = new Float64Array(n1 + (this.closed ? 1 : 0));
    const at = (k) => k % n1;
    for (let k = 1; k < cum.length; k++) cum[k] = cum[k - 1] + Math.hypot(LX[at(k)] - LX[k - 1], LZ[at(k)] - LZ[k - 1]);
    const total = cum[cum.length - 1];
    const N = Math.max(2, Math.floor(total / step) + (this.closed ? 0 : 1));
    /** Length of the route, metres. */
    this.length = this.closed ? N * step : total;
    this.n = N;
    this.x = new Float32Array(N);
    this.z = new Float32Array(N);
    this.lane = new Float32Array(N);
    this.half = new Float32Array(N);
    this.edge = new Int32Array(N);
    const scale = this.closed ? total / (N * step) : 1;
    let k = 0;
    for (let i = 0; i < N; i++) {
      const s = Math.min(total, i * step * scale);
      while (k < cum.length - 2 && cum[k + 1] < s) k++;
      const l = cum[k + 1] - cum[k];
      const t = l > 0 ? (s - cum[k]) / l : 0;
      const a = at(k);
      const b = at(k + 1);
      this.x[i] = LX[a] + (LX[b] - LX[a]) * t;
      this.z[i] = LZ[a] + (LZ[b] - LZ[a]) * t;
      this.lane[i] = t < 0.5 ? lane1[a] : lane1[b];
      this.half[i] = t < 0.5 ? half1[a] : half1[b];
      this.edge[i] = t < 0.5 ? edge1[a] : edge1[b];
    }
    // the step of a closed route is stretched a little so that it closes exactly
    this.step = this.length / (this.closed ? N : N - 1);
    /** Signed curvature per point (1/m, positive turning right). */
    this.curv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = this.closed ? (i - 2 + N) % N : Math.max(0, i - 2);
      const b = this.closed ? (i + 2) % N : Math.min(N - 1, i + 2);
      if (a === i || b === i) continue;
      const ax = this.x[i] - this.x[a];
      const az = this.z[i] - this.z[a];
      const bx = this.x[b] - this.x[i];
      const bz = this.z[b] - this.z[i];
      const la = Math.hypot(ax, az);
      const lb = Math.hypot(bx, bz);
      if (la < 1e-6 || lb < 1e-6) continue;
      const cross = (ax * bz - az * bx) / (la * lb);
      this.curv[i] = (2 * cross) / (la + lb);
    }
    /** @type {Crossing[]} */
    this.crossings = [];
    this._bridgeVersion = -1;
    this.updateCrossings();
  }

  /** Wrap or clamp a distance along the route. */
  wrap(s) {
    if (this.closed) {
      s %= this.length;
      return s < 0 ? s + this.length : s;
    }
    return s < 0 ? 0 : s > this.length ? this.length : s;
  }

  /** Index of the point at or before `s`, and the fraction to the next one. */
  _locate(s, out) {
    const f = this.wrap(s) / this.step;
    let i = Math.floor(f);
    if (i >= this.n) i = this.closed ? i % this.n : this.n - 1;
    out.i = i;
    out.t = f - Math.floor(f);
    if (!this.closed && i >= this.n - 1) {
      out.i = this.n - 2;
      out.t = 1;
    }
    return out;
  }

  /**
   * Position and heading at `s`, `delta` metres to the right of the lane line.
   * @param {number} s @param {number} delta
   * @param {RouteSample} out
   * @returns {RouteSample}
   */
  sample(s, delta, out) {
    const L = this._locate(s, _loc);
    const i = L.i;
    const j = this.closed ? (i + 1) % this.n : i + 1;
    const t = L.t;
    const x0 = this.x[i];
    const z0 = this.z[i];
    let hx = this.x[j] - x0;
    let hz = this.z[j] - z0;
    const l = Math.hypot(hx, hz) || 1;
    hx /= l;
    hz /= l;
    // heading blended with the next segment for smoothness
    const k = this.closed ? (j + 1) % this.n : Math.min(this.n - 1, j + 1);
    let gx = this.x[k] - this.x[j];
    let gz = this.z[k] - this.z[j];
    const lg = Math.hypot(gx, gz);
    if (lg > 1e-6 && k !== j) {
      gx /= lg;
      gz /= lg;
      const ix = (hx + gx) * 0.5;
      const iz = (hz + gz) * 0.5;
      // heading at the point: halfway between the previous and this segment at t = 0 ... t = 1 this and next
      const pi = this.closed ? (i - 1 + this.n) % this.n : Math.max(0, i - 1);
      let px = x0 - this.x[pi];
      let pz = z0 - this.z[pi];
      const lp = Math.hypot(px, pz);
      if (lp > 1e-6 && pi !== i) {
        px /= lp;
        pz /= lp;
      } else {
        px = hx;
        pz = hz;
      }
      const sx = (px + hx) * 0.5;
      const sz = (pz + hz) * 0.5;
      hx = sx + (ix - sx) * t;
      hz = sz + (iz - sz) * t;
      const lh = Math.hypot(hx, hz) || 1;
      hx /= lh;
      hz /= lh;
    }
    out.x = x0 + (this.x[j] - x0) * t + -hz * delta;
    out.z = z0 + (this.z[j] - z0) * t + hx * delta;
    out.hx = hx;
    out.hz = hz;
    out.i = t < 0.5 ? i : j;
    return out;
  }

  /** Lateral band of `delta` over water at point `i`: `[lo, hi]` (left bank .. right bank). */
  bounds(i, out) {
    out[0] = -(this.half[i] + this.lane[i]);
    out[1] = this.half[i] - this.lane[i];
    return out;
  }

  /** Recompute the bridge crossings when the bridge set grew. @returns {boolean} true when recomputed */
  updateCrossings() {
    const net = this.net;
    if (this._bridgeVersion === net.version) return false;
    this._bridgeVersion = net.version;
    const out = [];
    const N = this.n;
    const segs = this.closed ? N : N - 1;
    // bounding box of the route for a quick reject
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < N; i++) {
      if (this.x[i] < minX) minX = this.x[i];
      if (this.x[i] > maxX) maxX = this.x[i];
      if (this.z[i] < minZ) minZ = this.z[i];
      if (this.z[i] > maxZ) maxZ = this.z[i];
    }
    for (const b of net.bridges.values()) {
      const ax = b.axw;
      let bx0 = Infinity;
      let bx1 = -Infinity;
      let bz0 = Infinity;
      let bz1 = -Infinity;
      for (let q = 0; q < ax.length; q += 2) {
        bx0 = Math.min(bx0, ax[q]);
        bx1 = Math.max(bx1, ax[q]);
        bz0 = Math.min(bz0, ax[q + 1]);
        bz1 = Math.max(bz1, ax[q + 1]);
      }
      if (bx1 < minX - 20 || bx0 > maxX + 20 || bz1 < minZ - 20 || bz0 > maxZ + 20) continue;
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % N;
        const x0 = this.x[i];
        const z0 = this.z[i];
        const x1 = this.x[j];
        const z1 = this.z[j];
        if (Math.max(x0, x1) < bx0 || Math.min(x0, x1) > bx1 || Math.max(z0, z1) < bz0 || Math.min(z0, z1) > bz1) continue;
        for (let q = 2; q < ax.length; q += 2) {
          const h = segHit(x0, z0, x1, z1, ax[q - 2], ax[q - 1], ax[q], ax[q + 1]);
          if (!h) continue;
          const s = (i + h.t) * this.step;
          // ignore a second hit of the same bridge within a few metres (an axis vertex)
          if (out.some((c) => c.bridge === b.id && Math.abs(c.s - s) < 6)) continue;
          out.push(this._crossing(b, s, i, h));
        }
      }
    }
    out.sort((a, b) => a.s - b.s);
    this.crossings = out;
    return true;
  }

  _crossing(b, s, i, h) {
    const net = this.net;
    const j = (i + 1) % this.n;
    let hx = this.x[j] - this.x[i];
    let hz = this.z[j] - this.z[i];
    const l = Math.hypot(hx, hz) || 1;
    hx /= l;
    hz /= l;
    const px = this.x[i] + (this.x[j] - this.x[i]) * h.t;
    const pz = this.z[i] + (this.z[j] - this.z[i]) * h.t;
    // how far along the route the deck reaches on either side: half its width over the sine of the angle
    const sAx = projectOn(b.axw, px, pz);
    const e1 = { x: 0, z: 0 };
    const near = (sa) => {
      // point on the axis at distance sa
      const ax = b.axw;
      let acc = 0;
      for (let k = 2; k < ax.length; k += 2) {
        const sl = Math.hypot(ax[k] - ax[k - 2], ax[k + 1] - ax[k - 1]);
        if (acc + sl >= sa || k === ax.length - 2) {
          const t = sl > 0 ? Math.min(1, Math.max(0, (sa - acc) / sl)) : 0;
          e1.x = ax[k - 2] + (ax[k] - ax[k - 2]) * t;
          e1.z = ax[k - 1] + (ax[k + 1] - ax[k - 1]) * t;
          return { ux: (ax[k] - ax[k - 2]) / (sl || 1), uz: (ax[k + 1] - ax[k - 1]) / (sl || 1) };
        }
        acc += sl;
      }
      return { ux: 1, uz: 0 };
    };
    const u = near(sAx);
    const sin = Math.max(0.25, Math.abs(hx * u.uz - hz * u.ux));
    // a wide deck (a bridge-square such as the Blue Bridge) is a vault along the channel: its single axis says
    // nothing about where the channel bends under it, so only the 10 m either side of the axis are sampled
    const reach = Math.min(b.hw, 10) / sin + 1;
    const ii = Math.min(this.n - 1, Math.round(s / this.step) % this.n);
    const lo = -(this.half[ii] + this.lane[ii]);
    const hi = this.half[ii] - this.lane[ii];
    const n = Math.max(2, Math.ceil((hi - lo) / PROFILE_STEP) + 1);
    const clr = new Float32Array(n);
    const base = net.curb - b.th - net.waterLevel;
    for (let k = 0; k < n; k++) {
      const d = lo + k * PROFILE_STEP;
      let m = Infinity;
      for (let t = -2; t <= 2; t++) {
        const along = (reach * t) / 2;
        const x = px + hx * along + -hz * d;
        const z = pz + hz * along + hx * d;
        const sa = projectOn(b.axw, x, z);
        const c = base + deckRise(b, sa);
        if (c < m) m = c;
      }
      clr[k] = m;
    }
    return { s, bridge: b.id, name: b.n || '', reach, d0: lo, clr, lo, hi, cache: new Map() };
  }
}

const _loc = { i: 0, t: 0 };

/**
 * The band of lateral offsets (`delta`, relative to the lane line) where a vessel passes under a crossing.
 * @param {Crossing} c
 * @param {{key: string, height: number, top: number, beam: number}} vc height above water, half width of its
 *   top (the highest part), beam
 * @param {number} [margin] spare height (default BRIDGE_MARGIN)
 * @returns {number[]|null} `[lo, hi]` of the widest band, or null when it does not fit anywhere
 */
export function passInterval(c, vc, margin = BRIDGE_MARGIN) {
  const key = vc.key + '|' + margin;
  if (c.cache.has(key)) return c.cache.get(key);
  const need = vc.height + margin;
  const n = c.clr.length;
  const w = Math.ceil(vc.top / PROFILE_STEP);
  const side = vc.beam * 0.5 + 0.6; // keep the hull off the walls
  let best = null;
  let start = -1;
  for (let k = 0; k <= n; k++) {
    let ok = false;
    if (k < n) {
      const d = c.d0 + k * PROFILE_STEP;
      if (d - side >= c.lo && d + side <= c.hi) {
        ok = true;
        for (let q = Math.max(0, k - w); q <= Math.min(n - 1, k + w); q++) {
          if (c.clr[q] < need) {
            ok = false;
            break;
          }
        }
      }
    }
    if (ok && start < 0) start = k;
    if (!ok && start >= 0) {
      const lo = c.d0 + start * PROFILE_STEP;
      const hi = c.d0 + (k - 1) * PROFILE_STEP;
      if (!best || hi - lo > best[1] - best[0]) best = [lo, hi];
      start = -1;
    }
  }
  c.cache.set(key, best);
  return best;
}

/**
 * The highest clearance of a crossing and the offset where it is.
 * @param {Crossing} c @returns {{clr: number, delta: number}}
 */
export function bestClearance(c) {
  let m = -Infinity;
  let k = 0;
  for (let q = 0; q < c.clr.length; q++) if (c.clr[q] > m) (m = c.clr[q]), (k = q);
  return { clr: m, delta: c.d0 + k * PROFILE_STEP };
}
