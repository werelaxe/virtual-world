/**
 * `NavGraph`: one navigation graph (streets, tram, rail or water) in typed arrays, with the geometry services
 * every moving thing uses. No three.js; nothing here allocates per call.
 *
 * ## Vocabulary
 *
 * - **edge** `e`: index into the `edge*` arrays. Runs from node `edgeA[e]` to `edgeB[e]`.
 * - **directed edge** `de = e * 2 + dir`: dir 0 travels a -> b, dir 1 travels b -> a. `de ^ 1` is the opposite
 *   direction, `de >> 1` the edge. Every per-direction array (`deLanes`, `deTrim`, ...) is indexed by `de`.
 * - **s**: metres along the centre line *in the direction of travel*, 0 at the start node of `de`. All lanes of
 *   an edge share this parameter (a lane on the inside of a bend is simply a little shorter per unit of `s`:
 *   `stretch(de, s, offset)` gives the factor; the cursors of cursor.js use it to keep the true speed).
 * - **offset**: metres to the RIGHT of the direction of travel, measured from the centre line of the edge.
 * - **lane** `i` of `de`: `0` is the lane next to the centre line (leftmost), `lanes(de) - 1` the kerb lane.
 *   Right-hand traffic: `laneOffset(de, i) = deLane0[de] + i * deLaneW[de]`.
 * - The lanes of `de` are usable between `laneStart(de)` and `laneEnd(de)`: the stretch before the end node is
 *   the junction (`deTrim[de]`). Across it a vehicle follows a *connection* (a cubic Bezier from the end of
 *   the incoming lane to the start of the outgoing one).
 *
 * ```js
 * const g = ctx.world.nav.streets;
 * const de = g.locate(x, z, hx, hz, 30, hit) ;          // nearest lane of the right direction
 * g.sampleLane(de, hit.lane, hit.s, p);                 // p.x p.y p.z p.hx p.hz p.slope
 * g.connectLanes(de, lane, nextDe, g.laneInto(de, lane, nextDe), conn);
 * g.sampleConnection(conn, d, p);                       // d in 0..conn.length
 * ```
 */
import { NODE, EDGE, DE } from './const.js';

/**
 * @typedef {Object} NavSample
 * @property {number} x world @property {number} y world (surface height) @property {number} z world
 * @property {number} hx unit heading, east component @property {number} hz unit heading, south component
 *   (compass yaw = `Math.atan2(hx, -hz)`; `object.rotation.y = Math.atan2(-hx, -hz)` for a model facing -Z)
 * @property {number} slope rise per metre along the heading (positive uphill)
 */

/**
 * @typedef {Object} NavConnection the path across a junction; create with `createConnection()`, reuse
 * @property {number} deIn @property {number} deOut
 * @property {number} node the junction node
 * @property {number} sIn where the path leaves the incoming edge (s on `deIn`)
 * @property {number} sOut where it joins the outgoing edge (s on `deOut`)
 * @property {number} length metres
 * @property {number} turn signed angle between the two headings, radians (positive = right turn)
 * @property {number} radius approximate radius of the turn, metres (Infinity when straight)
 * @property {number} y0 @property {number} y1 surface heights at both ends
 * @property {Float32Array} p Bezier control points x0 z0 x1 z1 x2 z2 x3 z3
 * @property {Float32Array} lut cumulative length at 13 parameter values
 */

/**
 * @typedef {Object} NavHit result of `nearest`
 * @property {number} edge -1 when nothing is in range
 * @property {number} s metres along a -> b of the closest point of the centre line
 * @property {number} dist distance from the query point to that point
 * @property {number} x @property {number} z the closest point
 * @property {number} side signed lateral distance of the query point: positive = right of a -> b
 * @property {number} hx @property {number} hz unit tangent a -> b at the closest point
 */

/**
 * @typedef {Object} NavLaneHit result of `locate`
 * @property {number} de -1 when nothing is in range
 * @property {number} lane @property {number} s metres along the direction of travel
 * @property {number} offset lateral position of the query point, metres right of the direction of travel
 * @property {number} dist distance from the query point to the centre line of that lane
 */

const LUT_N = 12;

/** Heights of a flat world: used until the system installs the real provider, and in tests. */
export const FLAT_HEIGHTS = Object.freeze({
  curb: 0.15,
  road: () => 0,
  walk: () => 0.15,
});

const _a = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _b = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };

/** @returns {NavSample} */
export function createSample() {
  return { x: 0, y: 0, z: 0, hx: 0, hz: -1, slope: 0 };
}

/** @returns {NavConnection} */
export function createConnection() {
  return {
    deIn: -1,
    deOut: -1,
    node: -1,
    sIn: 0,
    sOut: 0,
    length: 0,
    turn: 0,
    radius: Infinity,
    y0: 0,
    y1: 0,
    p: new Float32Array(8),
    lut: new Float32Array(LUT_N + 1),
  };
}

/** @returns {NavHit} */
export function createHit() {
  return { edge: -1, s: 0, dist: Infinity, x: 0, z: 0, side: 0, hx: 1, hz: 0 };
}

/** @returns {NavLaneHit} */
export function createLaneHit() {
  return { de: -1, lane: 0, s: 0, offset: 0, dist: Infinity };
}

export class NavGraph {
  /**
   * @param {import('./build.js').GraphData} data
   * @param {{heights?: {curb: number, road: Function, walk: Function}, names?: string[]}} [opts]
   */
  constructor(data, opts = {}) {
    Object.assign(this, data);
    /** Height provider: `road(x, z, bridgeId)`, `walk(x, z, bridgeId)`, `curb`. Replaced by the nav system. */
    this.heights = opts.heights || FLAT_HEIGHTS;
    /** String table of the file (`edgeName[e]` indexes it). */
    this.names = opts.names || [''];
    this._stamp = new Uint32Array(this.edgeCount);
    this._query = 0;
    this._hit = createHit();
    let nb = 0;
    for (let i = 0; i < this.nodeCount; i++) if (this.nodeFlags[i] & NODE.BORDER) nb++;
    /** Nodes with the BORDER flag: where ways leave the mapped area. */
    this.borderNodes = new Int32Array(nb);
    for (let i = 0, k = 0; i < this.nodeCount; i++) if (this.nodeFlags[i] & NODE.BORDER) this.borderNodes[k++] = i;
    /** Set by `stretch`: the `s` up to which the factor it returned holds. */
    this.stretchEnd = Infinity;
  }

  /**
   * Directed edges by which traffic enters the city from beyond `bounds`: they leave a BORDER node within `r`
   * of a point. Spawn there what comes from outside; `Router.nextRandom` returns -1 where it leaves.
   * @param {number} x world @param {number} z world @param {number} r metres
   * @param {Int32Array} out receives directed edges
   * @param {number} [need] `DE.*` bits the direction must have (default `DE.PUBLIC`; `DE.DRIVE` for buses)
   * @returns {number} how many were written
   */
  borderEntries(x, z, r, out, need = DE.PUBLIC) {
    const r2 = r * r;
    let n = 0;
    const B = this.borderNodes;
    for (let k = 0; k < B.length; k++) {
      const node = B[k];
      const dx = this.nodeX[node] - x;
      const dz = this.nodeZ[node] - z;
      if (dx * dx + dz * dz > r2) continue;
      for (let p = this.nodeAdj0[node]; p < this.nodeAdj0[node + 1]; p++) {
        const o = this.adj[p];
        if ((this.deFlags[o] & need) !== need) continue;
        if (n >= out.length) return n;
        out[n++] = o;
      }
    }
    return n;
  }

  /* ------------------------------------------------------------------------------------------ topology */

  /** Node a directed edge starts at. */
  startNode(de) {
    return de & 1 ? this.edgeB[de >> 1] : this.edgeA[de >> 1];
  }

  /** Node a directed edge arrives at. */
  endNode(de) {
    return de & 1 ? this.edgeA[de >> 1] : this.edgeB[de >> 1];
  }

  /** Length of the centre line, metres. */
  length(de) {
    return this.edgeLen[de >> 1];
  }

  /** Number of lanes in this direction (0 = no traffic this way). For streets: after parking strips. */
  lanes(de) {
    return this.deLanes[de];
  }

  /** True when the kerb lane (`lanes(de) - 1`) of this direction is a bus lane (`DE.BUS_LANE`). */
  busLane(de) {
    return (this.deFlags[de] & DE.BUS_LANE) !== 0;
  }

  /** Lanes ordinary cars cruise in: `0 .. carLanes(de) - 1` (all lanes, less the bus lane). */
  carLanes(de) {
    return this.deFlags[de] & DE.BUS_LANE ? this.deLanes[de] - 1 : this.deLanes[de];
  }

  /** Lateral offset of the centre of a lane, metres right of the direction of travel. */
  laneOffset(de, lane) {
    return this.deLane0[de] + lane * this.deLaneW[de];
  }

  /** Lane width, metres. */
  laneWidth(de) {
    return this.deLaneW[de];
  }

  /** Where the lanes of `de` begin: s of the end of the junction at its start node. */
  laneStart(de) {
    return this.deTrim[de ^ 1];
  }

  /** Where the lanes of `de` end (stop line of an unmarked junction): s of the start of the junction ahead. */
  laneEnd(de) {
    return this.edgeLen[de >> 1] - this.deTrim[de];
  }

  /**
   * Where a vehicle stops for the end node of `de` (lights, a zebra, giving way): the end of the lanes, and
   * 2 m earlier where the node carries a crossing or lights, so that the zebra stays free.
   */
  stopS(de) {
    const node = de & 1 ? this.edgeA[de >> 1] : this.edgeB[de >> 1];
    const zebra = this.nodeFlags[node] & (NODE.SIGNAL | NODE.CROSSING | NODE.CROSSING_SIGNALS) ? 2 : 0;
    return Math.max(0, this.edgeLen[de >> 1] - this.deTrim[de] - zebra);
  }

  /** Speed limit, m/s (0 on foot edges and on tracks). */
  speed(de) {
    return this.edgeSpeed[de >> 1];
  }

  /** Class name of an edge (`'primary'`, `'footway'`, `'river'`, ...), '' for graphs without classes. */
  className(edge) {
    return this.classes ? this.classes[this.edgeClass[edge]] : '';
  }

  /** Street name of an edge ('' when unnamed). */
  nameOf(edge) {
    return this.names[this.edgeName[edge]] || '';
  }

  /** Number of edges at a node. */
  degree(node) {
    return this.nodeAdj0[node + 1] - this.nodeAdj0[node];
  }

  /** The i-th directed edge leaving a node, clockwise from north. */
  out(node, i) {
    return this.adj[this.nodeAdj0[node] + i];
  }

  /** Position of a directed edge among the legs of its start node (clockwise index), -1 when not found. */
  legIndex(de) {
    const n = this.startNode(de);
    for (let p = this.nodeAdj0[n], i = 0; p < this.nodeAdj0[n + 1]; p++, i++) if (this.adj[p] === de) return i;
    return -1;
  }

  /** True when vehicles may travel this direction. */
  drivable(de) {
    return (this.deFlags[de] & DE.DRIVE) !== 0;
  }

  /** True when the node is a BORDER node (traffic appears and disappears here). */
  isBorder(node) {
    return (this.nodeFlags[node] & NODE.BORDER) !== 0;
  }

  /**
   * Signed angle between the heading at the end of `deIn` and at the start of `deOut`, radians:
   * positive = right turn, negative = left turn, about +-PI = U-turn.
   */
  turn(deIn, deOut) {
    const ax = -this.deDirX[deIn ^ 1];
    const az = -this.deDirZ[deIn ^ 1];
    const bx = this.deDirX[deOut];
    const bz = this.deDirZ[deOut];
    return Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
  }

  /* ------------------------------------------------------------------------------------------ geometry */

  /**
   * Position, heading and slope at a distance along a directed edge, on a line parallel to the centre line.
   * @param {number} de
   * @param {number} s metres from the start node of `de` (clamped to the edge)
   * @param {number} offset metres to the right of the direction of travel
   * @param {NavSample} out
   * @param {0|1|2} [mode] 1 (default): height of the roadway (vehicles); 2: height of the pavement
   *   (pedestrians); 0: no height (`y` and `slope` are left at 0, cheapest)
   * @returns {NavSample} `out`
   */
  sample(de, s, offset, out, mode = 1) {
    const e = de >> 1;
    const back = de & 1;
    const len = this.edgeLen[e];
    if (s < 0) s = 0;
    else if (s > len) s = len;
    const sa = back ? len - s : s;
    const off = back ? -offset : offset;
    const vs = this.vs;
    const v0 = this.edgeV0[e];
    const v1 = this.edgeV0[e + 1] - 1;
    let i = v0;
    if (v1 - v0 > 8) {
      let lo = v0;
      let hi = v1 - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (vs[mid] <= sa) lo = mid;
        else hi = mid - 1;
      }
      i = lo;
    } else {
      while (i < v1 - 1 && vs[i + 1] < sa) i++;
    }
    const vx = this.vx;
    const vz = this.vz;
    const segLen = vs[i + 1] - vs[i];
    const t = segLen > 0 ? (sa - vs[i]) / segLen : 0;
    const ax = vx[i] + this.vmx[i] * off;
    const az = vz[i] + this.vmz[i] * off;
    const x = ax + (vx[i + 1] + this.vmx[i + 1] * off - ax) * t;
    const z = az + (vz[i + 1] + this.vmz[i + 1] * off - az) * t;
    let hx = 1;
    let hz = 0;
    if (segLen > 0) {
      hx = (vx[i + 1] - vx[i]) / segLen;
      hz = (vz[i + 1] - vz[i]) / segLen;
      // Round the heading over the vertices so that nothing snaps to a new direction.
      const w = Math.min(3, segLen * 0.5);
      const q0 = sa - vs[i];
      const q1 = vs[i + 1] - sa;
      let nx = 0;
      let nz = 0;
      let k = 0;
      if (q0 < w && i > v0) {
        const l = vs[i] - vs[i - 1];
        if (l > 0) {
          nx = (vx[i] - vx[i - 1]) / l;
          nz = (vz[i] - vz[i - 1]) / l;
          k = 0.5 * (1 - q0 / w);
        }
      } else if (q1 < w && i + 1 < v1) {
        const l = vs[i + 2] - vs[i + 1];
        if (l > 0) {
          nx = (vx[i + 2] - vx[i + 1]) / l;
          nz = (vz[i + 2] - vz[i + 1]) / l;
          k = 0.5 * (1 - q1 / w);
        }
      }
      if (k > 0) {
        hx += (nx - hx) * k;
        hz += (nz - hz) * k;
        const l = Math.hypot(hx, hz);
        if (l > 1e-6) {
          hx /= l;
          hz /= l;
        }
      }
    }
    if (back) {
      hx = -hx;
      hz = -hz;
    }
    out.x = x;
    out.z = z;
    out.hx = hx;
    out.hz = hz;
    out.y = 0;
    out.slope = 0;
    if (mode === 0) return out;
    const H = this.heights;
    const br = this.edgeBridge[e];
    if (mode === 2) {
      out.y = H.walk(x, z, br);
      if (br) out.slope = (H.walk(x + hx, z + hz, br) - H.walk(x - hx, z - hz, br)) * 0.5;
      return out;
    }
    let y = H.road(x, z, br);
    if (br) {
      out.slope = (H.road(x + hx, z + hz, br) - H.road(x - hx, z - hz, br)) * 0.5;
      // The deck begins at kerb height, the roadway before it lies 0.15 lower: take the step out over 4 m.
      const f = this.deFlags[de];
      if (f & (DE.BRIDGE_START | DE.BRIDGE_END)) {
        let d = Infinity;
        if (f & DE.BRIDGE_START) d = s;
        if (f & DE.BRIDGE_END && len - s < d) d = len - s;
        if (d < 4) {
          const q = 1 - d / 4;
          y -= H.curb * q * q * (3 - 2 * q);
        }
      }
    }
    out.y = y;
    return out;
  }

  /**
   * Metres travelled along the line `offset` metres right of the centre line per metre of `s`, at `s`: above 1
   * on the outside of a bend, below 1 on the inside, 1 on a straight. The factor holds up to `stretchEnd` (the
   * next vertex in the direction of travel, set by this call). Cursors divide by it so that a mover on an outer
   * lane or a wide pavement keeps its true speed.
   * @param {number} de @param {number} s @param {number} offset @returns {number} 0.25 .. 4
   */
  stretch(de, s, offset) {
    this.stretchEnd = Infinity;
    if (offset === 0) return 1;
    const e = de >> 1;
    const back = de & 1;
    const len = this.edgeLen[e];
    const v0 = this.edgeV0[e];
    const v1 = this.edgeV0[e + 1] - 1;
    if (v1 - v0 < 2) return 1;
    if (s < 0) s = 0;
    else if (s > len) s = len;
    const sa = back ? len - s : s;
    const off = back ? -offset : offset;
    const vs = this.vs;
    // the segment ahead: forwards vs[lo] <= sa < vs[lo + 1], backwards vs[lo] < sa <= vs[lo + 1] (with a
    // micrometre of tolerance, so that a cursor that stopped exactly on a vertex sees the segment beyond it)
    let lo = v0;
    let hi = v1 - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (back ? vs[mid] < sa - 1e-6 : vs[mid] <= sa + 1e-6) lo = mid;
      else hi = mid - 1;
    }
    this.stretchEnd = back ? len - vs[lo] : vs[lo + 1];
    const segLen = vs[lo + 1] - vs[lo];
    if (!(segLen > 1e-3)) return 1;
    const dx = this.vx[lo + 1] + this.vmx[lo + 1] * off - this.vx[lo] - this.vmx[lo] * off;
    const dz = this.vz[lo + 1] + this.vmz[lo + 1] * off - this.vz[lo] - this.vmz[lo] * off;
    const k = Math.hypot(dx, dz) / segLen;
    return k < 0.25 ? 0.25 : k > 4 ? 4 : k;
  }

  /** `sample` on the centre line of a lane. @returns {NavSample} */
  sampleLane(de, lane, s, out, mode = 1) {
    return this.sample(de, s, this.deLane0[de] + lane * this.deLaneW[de], out, mode);
  }

  /**
   * Number of points `polyline` writes for this edge and step.
   * @param {number} de @param {number} [step] see `polyline`
   */
  polylineSize(de, step = 0) {
    const e = de >> 1;
    const v0 = this.edgeV0[e];
    const v1 = this.edgeV0[e + 1];
    if (!(step > 0)) return v1 - v0;
    let n = 1;
    for (let i = v0; i < v1 - 1; i++) n += Math.max(1, Math.ceil((this.vs[i + 1] - this.vs[i]) / step));
    return n;
  }

  /**
   * The line of a directed edge at a lateral offset as world points with heights, in the direction of travel.
   * @param {number} de
   * @param {number} offset metres right of the direction of travel (0 = centre line)
   * @param {Float32Array|number[]} out receives x, y, z triples
   * @param {0|1|2} [mode] as in `sample`
   * @param {number} [step] when > 0, long segments are subdivided so that points are at most this far apart
   *   (use about 5 on bridges, whose height changes between the vertices)
   * @param {number} [at] index of the first triple to write (default 0)
   * @returns {number} points written (never more than fit into `out`)
   */
  polyline(de, offset, out, mode = 1, step = 0, at = 0) {
    const e = de >> 1;
    const back = de & 1;
    const len = this.edgeLen[e];
    const v0 = this.edgeV0[e];
    const v1 = this.edgeV0[e + 1] - 1;
    const cap = Math.floor(out.length / 3);
    let n = at;
    const count = v1 - v0;
    for (let k = 0; k <= count && n < cap; k++) {
      const i = back ? v1 - k : v0 + k;
      const s = back ? len - this.vs[i] : this.vs[i];
      const j = back ? i + 1 : i - 1;
      const s0 = k > 0 ? (back ? len - this.vs[j] : this.vs[j]) : s;
      const parts = k > 0 && step > 0 ? Math.max(1, Math.ceil((s - s0) / step)) : 1;
      for (let q = 1; q <= parts && n < cap; q++) {
        this.sample(de, q === parts ? s : s0 + ((s - s0) * q) / parts, offset, _a, mode);
        out[n * 3] = _a.x;
        out[n * 3 + 1] = _a.y;
        out[n * 3 + 2] = _a.z;
        n++;
      }
    }
    return n - at;
  }

  /* ----------------------------------------------------------------------------------------- junctions */

  /**
   * The path across the junction between two edges: from the end of the line at `offIn` on `deIn` to the start
   * of the line at `offOut` on `deOut` (`deOut` must leave the node `deIn` arrives at).
   * @param {number} deIn @param {number} offIn @param {number} deOut @param {number} offOut
   * @param {NavConnection} conn filled in
   * @param {0|1|2} [mode] heights as in `sample`
   * @returns {NavConnection} `conn`
   */
  connect(deIn, offIn, deOut, offOut, conn, mode = 1) {
    const sIn = this.edgeLen[deIn >> 1] - this.deTrim[deIn];
    const sOut = this.deTrim[deOut ^ 1];
    this.sample(deIn, sIn, offIn, _a, mode);
    this.sample(deOut, sOut, offOut, _b, mode);
    const p = conn.p;
    const dx = _b.x - _a.x;
    const dz = _b.z - _a.z;
    const chord = Math.hypot(dx, dz);
    const dot = Math.max(-1, Math.min(1, _a.hx * _b.hx + _a.hz * _b.hz));
    const cross = _a.hx * _b.hz - _a.hz * _b.hx;
    const theta = Math.acos(dot);
    const c4 = Math.cos(theta / 4);
    const k = chord / (3 * c4 * c4);
    p[0] = _a.x;
    p[1] = _a.z;
    p[2] = _a.x + _a.hx * k;
    p[3] = _a.z + _a.hz * k;
    p[4] = _b.x - _b.hx * k;
    p[5] = _b.z - _b.hz * k;
    p[6] = _b.x;
    p[7] = _b.z;
    const lut = conn.lut;
    let px = p[0];
    let pz = p[1];
    let acc = 0;
    lut[0] = 0;
    for (let i = 1; i <= LUT_N; i++) {
      const t = i / LUT_N;
      const u = 1 - t;
      const b0 = u * u * u;
      const b1 = 3 * u * u * t;
      const b2 = 3 * u * t * t;
      const b3 = t * t * t;
      const x = b0 * p[0] + b1 * p[2] + b2 * p[4] + b3 * p[6];
      const z = b0 * p[1] + b1 * p[3] + b2 * p[5] + b3 * p[7];
      acc += Math.hypot(x - px, z - pz);
      lut[i] = acc;
      px = x;
      pz = z;
    }
    conn.deIn = deIn;
    conn.deOut = deOut;
    conn.node = this.endNode(deIn);
    conn.sIn = sIn;
    conn.sOut = sOut;
    conn.length = acc;
    conn.turn = Math.atan2(cross, dot);
    conn.radius = theta > 0.05 ? chord / (2 * Math.sin(theta / 2)) : Infinity;
    conn.y0 = _a.y;
    conn.y1 = _b.y;
    return conn;
  }

  /** `connect` between the centre lines of two lanes. @returns {NavConnection} */
  connectLanes(deIn, laneIn, deOut, laneOut, conn) {
    return this.connect(deIn, this.laneOffset(deIn, laneIn), deOut, this.laneOffset(deOut, laneOut), conn, 1);
  }

  /**
   * Position, heading and slope at a distance along a connection.
   * @param {NavConnection} conn @param {number} d metres from its start (clamped)
   * @param {NavSample} out
   * @returns {NavSample} `out`
   */
  sampleConnection(conn, d, out) {
    const L = conn.length;
    const lut = conn.lut;
    const p = conn.p;
    let t = 0;
    if (L > 1e-6) {
      if (d <= 0) t = 0;
      else if (d >= L) t = 1;
      else {
        let i = Math.min(LUT_N - 1, Math.floor((d / L) * LUT_N));
        while (i > 0 && lut[i] > d) i--;
        while (i < LUT_N - 1 && lut[i + 1] < d) i++;
        const seg = lut[i + 1] - lut[i];
        t = (i + (seg > 0 ? (d - lut[i]) / seg : 0)) / LUT_N;
      }
    }
    const u = 1 - t;
    out.x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
    out.z = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
    let hx = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
    let hz = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
    let l = Math.hypot(hx, hz);
    if (l < 1e-6) {
      // degenerate curve (both ends coincide): keep the outgoing heading
      hx = this.deDirX[conn.deOut];
      hz = this.deDirZ[conn.deOut];
      l = 1;
    }
    out.hx = hx / l;
    out.hz = hz / l;
    const f = L > 1e-6 ? Math.max(0, Math.min(1, d / L)) : 1;
    out.y = conn.y0 + (conn.y1 - conn.y0) * f;
    out.slope = L > 1e-6 ? (conn.y1 - conn.y0) / L : 0;
    return out;
  }

  /**
   * The lane of `deOut` a vehicle in `laneIn` of `deIn` arrives in: left turns keep to the inside, right turns
   * to the kerb, going straight keeps the relative position.
   */
  laneInto(deIn, laneIn, deOut) {
    const nIn = this.deLanes[deIn];
    const nOut = this.deLanes[deOut];
    if (nOut <= 1) return 0;
    const t = this.turn(deIn, deOut);
    if (t < -0.6) return Math.min(laneIn, nOut - 1);
    if (t > 0.6) return Math.max(0, nOut - 1 - (nIn - 1 - laneIn));
    if (nIn <= 1) return nOut - 1; // keep right
    if (this._fork(deIn)) {
      const f = this._forkLanes(deIn, deOut, t);
      const lo = f & 15;
      const hi = f >> 4;
      if (lo > 0) return Math.max(0, nOut - 1 - Math.max(0, hi - laneIn)); // the right branch: from the kerb
      if (hi < nIn - 1) return Math.min(laneIn, nOut - 1);
    }
    if (nOut < nIn) {
      const lo = this._throughFrom(deIn, nOut);
      if (lo >= 0) return Math.max(0, Math.min(nOut - 1, laneIn - lo));
    }
    return Math.round((laneIn * (nOut - 1)) / (nIn - 1));
  }

  /**
   * Straight on into a street with fewer lanes (`own`) where others turn off: the first of the lanes that lead on.
   * The kerb lane is left to those who turn right, then the inside lane to those who turn left. -1: nobody turns
   * off here, the lanes merge.
   */
  _throughFrom(deIn, own) {
    if (!this._offs) this._offs = new Int8Array(this.edgeCount * 2).fill(-1);
    let v = this._offs[deIn];
    if (v < 0) {
      v = 0;
      const n = this.endNode(deIn);
      for (let p = this.nodeAdj0[n]; p < this.nodeAdj0[n + 1]; p++) {
        const o = this.adj[p];
        if (o === (deIn ^ 1) || this.deLanes[o] === 0 || !(this.deFlags[o] & DE.PUBLIC)) continue;
        const t = this.turn(deIn, o);
        if (t < -0.6) v |= 1;
        else if (t > 0.6) v |= 2;
      }
      this._offs[deIn] = v;
    }
    if (v === 0) return -1;
    const more = this.deLanes[deIn] - own;
    return v === 1 ? more : v === 2 ? 0 : more >> 1;
  }

  /**
   * Bit mask of the lanes of `deIn` from which the move to `deOut` is made: bit i = lane i. Left turns and
   * U-turns from the inside lane, right turns from the kerb lane, straight on from any lane; where the way forks
   * without a turn (a slip road, a ramp) each branch from the lanes on its side, so that nobody cuts across. Where
   * nothing leads straight on, the turns share the lanes between them (the middle one of three serves both), as many
   * as the street they lead into can take.
   */
  lanesToward(deIn, deOut) {
    const n = this.deLanes[deIn];
    if (n <= 1) return 1;
    const t = this.turn(deIn, deOut);
    if (Math.abs(t) > 0.6) {
      const w = this._turnsOnly(deIn);
      const k = w === 0 ? 1 : Math.min(this.deLanes[deOut], w === 1 ? n : (n + 1) >> 1);
      return t < 0 ? (1 << k) - 1 : ((1 << k) - 1) << (n - k);
    }
    if (this._fork(deIn)) {
      const f = this._forkLanes(deIn, deOut, t);
      return ((1 << ((f >> 4) + 1)) - 1) & ~((1 << (f & 15)) - 1);
    }
    const own = this.deLanes[deOut];
    if (own < n) {
      const lo = this._throughFrom(deIn, own);
      if (lo >= 0) return ((1 << own) - 1) << lo;
    }
    return (1 << n) - 1;
  }

  /**
   * Can one only turn at the end of `deIn`? 1: into one street and no other, 2: to the left or to the right,
   * 0: no (something leads straight on, or two streets lead off to the same side). Cached.
   */
  _turnsOnly(deIn) {
    if (!this._turns) this._turns = new Int8Array(this.edgeCount * 2).fill(-1);
    let v = this._turns[deIn];
    if (v < 0) {
      const n = this.endNode(deIn);
      let left = 0;
      let right = 0;
      let on = 0;
      for (let p = this.nodeAdj0[n]; p < this.nodeAdj0[n + 1]; p++) {
        const o = this.adj[p];
        if (o === (deIn ^ 1) || this.deLanes[o] === 0 || !(this.deFlags[o] & DE.PUBLIC)) continue;
        const t = this.turn(deIn, o);
        if (t < -0.6) left++;
        else if (t > 0.6) right++;
        else on++;
      }
      v = on > 0 || left > 1 || right > 1 ? 0 : left + right;
      this._turns[deIn] = v;
    }
    return v;
  }

  /** Does `deIn` lead on into two streets or more without a turn? Cached. */
  _fork(deIn) {
    if (!this._forks) this._forks = new Int8Array(this.edgeCount * 2).fill(-1);
    let v = this._forks[deIn];
    if (v < 0) {
      const n = this.endNode(deIn);
      let k = 0;
      for (let p = this.nodeAdj0[n]; p < this.nodeAdj0[n + 1]; p++) {
        const o = this.adj[p];
        if (o !== (deIn ^ 1) && this.deLanes[o] > 0 && Math.abs(this.turn(deIn, o)) <= 0.6) k++;
      }
      v = k > 1 ? 1 : 0;
      this._forks[deIn] = v;
    }
    return v === 1;
  }

  /** At a fork: the lanes of `deIn` that lead into `deOut` (whose turn is `t`): first | last << 4. */
  _forkLanes(deIn, deOut, t) {
    const n = this.deLanes[deIn];
    const own = this.deLanes[deOut];
    const node = this.endNode(deIn);
    let left = 0;
    let right = 0;
    let main = true;
    for (let p = this.nodeAdj0[node]; p < this.nodeAdj0[node + 1]; p++) {
      const o = this.adj[p];
      const k = this.deLanes[o];
      if (o === deOut || o === (deIn ^ 1) || k === 0) continue;
      const t2 = this.turn(deIn, o);
      if (Math.abs(t2) > 0.6) continue;
      if (t2 < t || (t2 === t && o < deOut)) left += k;
      else right += k;
      if (k > own) main = false;
    }
    let lo = left > 0 ? n - own - right : 0;
    let hi = right > 0 ? own + left - 1 : n - 1;
    // the main branch takes the lanes nobody else leads
    if (main) {
      if (left > 0) lo = Math.min(lo, left);
      if (right > 0) hi = Math.max(hi, n - right - 1);
    }
    lo = Math.max(0, Math.min(n - 1, lo));
    hi = Math.max(lo, Math.min(n - 1, hi));
    return lo | (hi << 4);
  }

  /* ------------------------------------------------------------------------------------------ priority */

  /**
   * Do two moves through the same junction cross or merge? (`in*` arrive at the node, `out*` leave it.)
   * Moves from the same approach never conflict here: they follow each other.
   */
  conflicts(in1, out1, in2, out2) {
    if (in1 === in2) return false;
    const node = this.endNode(in1);
    if (this.endNode(in2) !== node) return false;
    if (out1 === out2) return true;
    const M = this.degree(node) * 2;
    // around the node clockwise, each leg has its arriving lanes first, then its leaving lanes
    const a = this.legIndex(in1 ^ 1) * 2;
    const b = this.legIndex(out1) * 2 + 1;
    const c = this.legIndex(in2 ^ 1) * 2;
    const d = this.legIndex(out2) * 2 + 1;
    const span = (b - a + M) % M;
    const ic = (c - a + M) % M < span;
    const id = (d - a + M) % M < span;
    return ic !== id;
  }

  /**
   * At an unsignalled junction: must the move `in1 -> out1` give way to `in2 -> out2`? Lower priority rank
   * yields (`deRank`: signs, road class, roundabouts); among equals a left turn yields to oncoming traffic,
   * whoever turns yields when two moves merge, and otherwise the vehicle coming from the right goes first.
   */
  yields(in1, out1, in2, out2) {
    const r1 = this.deRank[in1];
    const r2 = this.deRank[in2];
    if (r1 !== r2) return r1 < r2;
    const h1x = -this.deDirX[in1 ^ 1];
    const h1z = -this.deDirZ[in1 ^ 1];
    const v2x = this.deDirX[in2 ^ 1]; // from the node towards where the other comes from
    const v2z = this.deDirZ[in2 ^ 1];
    const t1 = this.turn(in1, out1);
    const t2 = this.turn(in2, out2);
    const facing = h1x * v2x + h1z * v2z; // 1 = head-on
    if (facing > 0.7) {
      const left1 = t1 < -0.5;
      const left2 = t2 < -0.5;
      if (left1 !== left2) return left1;
    }
    if (out1 === out2 && Math.abs(Math.abs(t1) - Math.abs(t2)) > 0.3) return Math.abs(t1) > Math.abs(t2);
    const cross = h1x * v2z - h1z * v2x; // > 0: the other comes from my right
    if (Math.abs(cross) > 0.2) return cross > 0;
    return in1 > in2;
  }

  /* ------------------------------------------------------------------------------------------- spatial */

  /**
   * Nearest edge to a point.
   * @param {number} x @param {number} z
   * @param {number} maxDist metres
   * @param {NavHit} out
   * @param {0|1|2|3} [kind] 0 any edge; 1 drivable in some direction; 2 walkable (WALK flag or a pavement
   *   side); 3 open to ordinary traffic in some direction
   * @returns {number} the edge, -1 when none is within `maxDist`
   */
  nearest(x, z, maxDist, out, kind = 0) {
    const g = this.grid;
    out.edge = -1;
    out.dist = Infinity;
    let best = maxDist;
    const i0 = Math.max(0, Math.floor((x - maxDist - g.minX) / g.cell));
    const i1 = Math.min(g.cols - 1, Math.floor((x + maxDist - g.minX) / g.cell));
    const j0 = Math.max(0, Math.floor((z - maxDist - g.minZ) / g.cell));
    const j1 = Math.min(g.rows - 1, Math.floor((z + maxDist - g.minZ) / g.cell));
    const stamp = this._stamp;
    const id = this._nextQuery();
    const vx = this.vx;
    const vz = this.vz;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const c = j * g.cols + i;
        for (let q = g.start[c]; q < g.start[c + 1]; q++) {
          const e = g.items[q];
          if (stamp[e] === id) continue;
          stamp[e] = id;
          if (kind && !this._isKind(e, kind)) continue;
          for (let v = this.edgeV0[e], v1 = this.edgeV0[e + 1] - 1; v < v1; v++) {
            const ax = vx[v];
            const az = vz[v];
            const dx = vx[v + 1] - ax;
            const dz = vz[v + 1] - az;
            const l2 = dx * dx + dz * dz;
            let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const qx = ax + dx * t;
            const qz = az + dz * t;
            const d = Math.hypot(qx - x, qz - z);
            if (d <= best) {
              best = d;
              const l = Math.sqrt(l2);
              out.edge = e;
              out.dist = d;
              out.x = qx;
              out.z = qz;
              out.s = this.vs[v] + l * t;
              out.hx = l > 0 ? dx / l : 1;
              out.hz = l > 0 ? dz / l : 0;
              // right of (dx, dz) is (-dz, dx)
              out.side = l > 0 ? ((x - ax) * -dz + (z - az) * dx) / l : 0;
            }
          }
        }
      }
    }
    return out.edge;
  }

  /**
   * Edges that come within `r` metres of a point.
   * @param {number} x @param {number} z @param {number} r
   * @param {Int32Array} out receives edge indices
   * @param {0|1|2|3} [kind] as in `nearest`
   * @returns {number} how many were written (at most `out.length`)
   */
  edgesInRadius(x, z, r, out, kind = 0) {
    const g = this.grid;
    const i0 = Math.max(0, Math.floor((x - r - g.minX) / g.cell));
    const i1 = Math.min(g.cols - 1, Math.floor((x + r - g.minX) / g.cell));
    const j0 = Math.max(0, Math.floor((z - r - g.minZ) / g.cell));
    const j1 = Math.min(g.rows - 1, Math.floor((z + r - g.minZ) / g.cell));
    const stamp = this._stamp;
    const id = this._nextQuery();
    const vx = this.vx;
    const vz = this.vz;
    const r2 = r * r;
    let n = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const c = j * g.cols + i;
        for (let q = g.start[c]; q < g.start[c + 1]; q++) {
          const e = g.items[q];
          if (stamp[e] === id) continue;
          stamp[e] = id;
          if (kind && !this._isKind(e, kind)) continue;
          let hit = false;
          for (let v = this.edgeV0[e], v1 = this.edgeV0[e + 1] - 1; v < v1 && !hit; v++) {
            const ax = vx[v];
            const az = vz[v];
            const dx = vx[v + 1] - ax;
            const dz = vz[v + 1] - az;
            const l2 = dx * dx + dz * dz;
            let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const qx = ax + dx * t - x;
            const qz = az + dz * t - z;
            hit = qx * qx + qz * qz <= r2;
          }
          if (hit) {
            if (n >= out.length) return n;
            out[n++] = e;
          }
        }
      }
    }
    return n;
  }

  /**
   * The lane a point is on (or nearest to): for things that do not follow the graph themselves (a tram seen
   * by the cars, a carriage, the player) and for placing a new vehicle.
   * @param {number} x @param {number} z
   * @param {number} hx heading east component; pass 0, 0 when the direction does not matter
   * @param {number} hz heading south component
   * @param {number} maxDist metres
   * @param {NavLaneHit} out
   * @param {boolean} [publicOnly] only lanes open to ordinary traffic
   * @returns {number} the directed edge, -1 when no lane is within `maxDist`
   */
  locate(x, z, hx, hz, maxDist, out, publicOnly = false) {
    const g = this.grid;
    out.de = -1;
    out.dist = Infinity;
    let best = maxDist;
    const reach = maxDist + 12; // lanes lie up to this far from their centre line
    const i0 = Math.max(0, Math.floor((x - reach - g.minX) / g.cell));
    const i1 = Math.min(g.cols - 1, Math.floor((x + reach - g.minX) / g.cell));
    const j0 = Math.max(0, Math.floor((z - reach - g.minZ) / g.cell));
    const j1 = Math.min(g.rows - 1, Math.floor((z + reach - g.minZ) / g.cell));
    const stamp = this._stamp;
    const id = this._nextQuery();
    const vx = this.vx;
    const vz = this.vz;
    const need = publicOnly ? DE.PUBLIC : DE.DRIVE;
    const directed = hx !== 0 || hz !== 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const c = j * g.cols + i;
        for (let q = g.start[c]; q < g.start[c + 1]; q++) {
          const e = g.items[q];
          if (stamp[e] === id) continue;
          stamp[e] = id;
          const f0 = this.deFlags[2 * e] & need;
          const f1 = this.deFlags[2 * e + 1] & need;
          if (!f0 && !f1) continue;
          for (let v = this.edgeV0[e], v1 = this.edgeV0[e + 1] - 1; v < v1; v++) {
            const ax = vx[v];
            const az = vz[v];
            const dx = vx[v + 1] - ax;
            const dz = vz[v + 1] - az;
            const l = Math.hypot(dx, dz);
            if (!(l > 0)) continue;
            const ux = dx / l;
            const uz = dz / l;
            let along = (x - ax) * ux + (z - az) * uz;
            const lat = (x - ax) * -uz + (z - az) * ux; // right of a -> b
            const over = along < 0 ? -along : along > l ? along - l : 0;
            if (over > best) continue;
            along = along < 0 ? 0 : along > l ? l : along;
            const hd = directed ? ux * hx + uz * hz : 0;
            for (let dir = 0; dir < 2; dir++) {
              if (!(dir ? f1 : f0)) continue;
              if (directed && (dir ? -hd : hd) < 0.3) continue;
              const de = 2 * e + dir;
              const off = dir ? -lat : lat;
              const n = this.deLanes[de];
              const w = this.deLaneW[de];
              let lane = w > 0 ? Math.round((off - this.deLane0[de]) / w) : 0;
              lane = lane < 0 ? 0 : lane >= n ? n - 1 : lane;
              const res = off - (this.deLane0[de] + lane * w);
              const d = Math.hypot(res, over);
              if (d < best) {
                best = d;
                out.de = de;
                out.lane = lane;
                out.offset = off;
                out.dist = d;
                const sa = this.vs[v] + along;
                out.s = dir ? this.edgeLen[e] - sa : sa;
              }
            }
          }
        }
      }
    }
    return out.de;
  }

  _nextQuery() {
    if (++this._query >= 0xffffffff) {
      this._stamp.fill(0);
      this._query = 1;
    }
    return this._query;
  }

  _isKind(e, kind) {
    if (kind === 1) return ((this.deFlags[2 * e] | this.deFlags[2 * e + 1]) & DE.DRIVE) !== 0;
    if (kind === 3) return ((this.deFlags[2 * e] | this.deFlags[2 * e + 1]) & DE.PUBLIC) !== 0;
    return (this.edgeFlags[e] & EDGE.WALK) !== 0 || this.edgeSl[e] > 0 || this.edgeSr[e] > 0;
  }
}
