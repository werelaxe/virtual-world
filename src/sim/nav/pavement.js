/**
 * Pavements that end in the road: a pass over the finished street graph, in the worker that builds it.
 *
 * The pavements of the map are offsets from the centre lines of the streets, so the pavement on the inner side of a
 * slip road runs out into the lanes of the street it joins, and where no other pavement begins there the people on it
 * walk up to the very node and turn round among the cars. This is what is done about it:
 *
 * - a pavement that leads nowhere at both ends (the wedge between two carriageways) and lies in car lanes anywhere
 *   is taken away: nobody gets there, and nobody gets off it;
 * - where one end leads nowhere, the walkers turn back before the lanes that cut it off: `walkCut` holds how much of the lane is left
 *   out there (`WalkNet.reach`); so do the ways walked down the middle (yard entries, paths) that end in a street;
 * - whoever waits to cross waits clear of the trams and of the cars that turn there: `walkHold` holds how far from
 *   the node that is, where the kerb of the crossing is not (`WalkNet.step`);
 * - a pavement beside a tram track is only as wide as the trams leave it: `walkBand` (`WalkNet.halfWidth`);
 * - a footway of the map that runs along inside a car lane (the street is drawn wider than it is, or the footway beside
 *   the place it has) is walked beside the lane: `walkShift` holds how far to the right of its line (`WalkNet.offset`).
 */
import { DE, EDGE } from './const.js';
import { NavGraph, createConnection } from './graph.js';
import { WalkNet, walkLane, wdEdge, wdSide, createWalkStep } from './walk.js';

/** Steps that cost more than this are not taken by the people in the streets (`WalkNet.nextRandom`). */
const STEP_COST = 100;
/** Half the width a car takes in its lane, metres, and the room a walker keeps from it. */
const LANE_HALF = 1.3;
/** The same for the curves cars and buses take from lane to lane across a junction (the back of a bus cuts them). */
const TURN_HALF = 1.6;
/** Curves reach this far from the node they belong to, metres. */
const TURN_FAR = 30;
/** A path that comes out on a street has left it when its line has been clear of the lanes for this long, metres. */
const PATH_CLEAR = 4;
/** A footway inside a lane: half the width it keeps beside the lane, the furthest it is moved, metres. */
const SIDE_HALF = 0.4;
const SHIFT_MAX = 3.5;
/** Half a tram and the room beside it, and how far back from their kerb people wait for it to pass, metres. */
const TRAM_HALF = 1.65;
const HOLD_MAX = 9;

/**
 * @param {Object} g street graph data with its signals, changed in place (`edgeSl`, `edgeSr`, `walkCut`, `walkHold`, ...)
 * @param {Object|null} [tram] tram graph data
 * @returns {{gone: number, metres: number, cut: number}} pavements taken away, their length, ends cut short
 */
export function tidyPavements(g, tram = null) {
  const graph = new NavGraph(g);
  graph.laneMap = laneMap(graph);
  graph.turns = new Turns(graph);
  const walk = new WalkNet(graph);
  const options = new Int32Array(64);
  const near = new Int32Array(256);
  const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
  let gone = 0;
  let metres = 0;
  /** @type {Map<number, number>} walk lane -> metres left out at its end */
  const cuts = new Map();
  /**
   * Metres of `wd` from its end back to where it is clear of the lanes of every street for good (a wedge between two
   * carriageways is crossed by the lanes that part there: what lies beyond them is no place to walk to either).
   */
  const inRoad = (wd, e, clear = Infinity) => {
    const len = g.edgeLen[e];
    let cut = 0;
    for (let d = 0.25; d < len && d < cut + clear; d += 0.5) {
      walk.sample(wd, len - d, 0, p, 0);
      if (inLanes(graph, p.x, p.z, e, near) || graph.turns.at(p.x, p.z, e)) cut = d + 0.75;
    }
    return cut > len ? len : cut;
  };
  const dead = (wd) => walk.options(wd, options, null, STEP_COST) === 0;
  // every street once, and again whatever loses its continuation when a pavement goes
  const todo = [];
  for (let e = g.edgeCount - 1; e >= 0; e--) todo.push(e);
  const look = (e, side) => {
    if (!walk.walkable(e, side)) return;
    if (side === 0) {
      lookPath(e);
      return;
    }
    const wd = walkLane(e, side, 0);
    const d0 = dead(wd);
    const d1 = dead(wd ^ 1);
    if (!d0 && !d1) return;
    const c0 = d0 ? inRoad(wd, e) : 0;
    const c1 = d1 ? inRoad(wd ^ 1, e) : 0;
    if (c0 + c1 === 0) return;
    if ((d0 && d1) || c0 + c1 > 0.6 * g.edgeLen[e]) {
      (side === 1 ? g.edgeSl : g.edgeSr)[e] = 0;
      cuts.delete(wd);
      cuts.delete(wd ^ 1);
      gone++;
      metres += g.edgeLen[e];
      for (let k = 0; k < 2; k++) {
        const node = k === 0 ? g.edgeA[e] : g.edgeB[e];
        for (let q = g.nodeAdj0[node]; q < g.nodeAdj0[node + 1]; q++) if (g.adj[q] >> 1 !== e) todo.push(g.adj[q] >> 1);
      }
      return;
    }
    if (c0 > 0) cuts.set(wd, c0);
    if (c1 > 0) cuts.set(wd ^ 1, c1);
  };
  // a yard entry or a path whose line ends at the centre line of the street it comes out on, with the pavement mapped
  // across it on its own: people walked on over it into the middle of Nevsky and turned round there
  const lookPath = (e) => {
    if (g.edgeFlags[e] & EDGE.CROSSING) return;
    const wd = walkLane(e, 0, 0);
    const c0 = dead(wd) ? inRoad(wd, e, PATH_CLEAR) : 0;
    const c1 = dead(wd ^ 1) ? inRoad(wd ^ 1, e, PATH_CLEAR) : 0;
    if (c0 + c1 === 0) return;
    if (c0 + c1 > 0.6 * g.edgeLen[e]) {
      g.edgeFlags[e] &= ~EDGE.WALK;
      cuts.delete(wd);
      cuts.delete(wd ^ 1);
      gone++;
      metres += g.edgeLen[e];
      for (let k = 0; k < 2; k++) {
        const node = k === 0 ? g.edgeA[e] : g.edgeB[e];
        for (let q = g.nodeAdj0[node]; q < g.nodeAdj0[node + 1]; q++) if (g.adj[q] >> 1 !== e) todo.push(g.adj[q] >> 1);
      }
      return;
    }
    if (c0 > 0) cuts.set(wd, c0);
    if (c1 > 0) cuts.set(wd ^ 1, c1);
  };
  while (todo.length > 0) {
    const e = todo.pop();
    look(e, 0);
    look(e, 1);
    look(e, 2);
  }
  g.walkCut = { wd: Int32Array.from(cuts.keys()), cut: Float32Array.from(cuts.values()) };
  const rails = tram && tram.edgeCount > 0 ? new NavGraph(tram) : null;
  const moved = shifts(g, graph, walk, near);
  g.walkShift = { e: Int32Array.from(moved.keys()), d: Float32Array.from(moved.values()) };
  walk.shifts = moved;
  g.walkHold = holds(g, graph, walk, rails);
  g.walkBand = bands(g, walk, rails, moved);
  return { gone, metres, cut: cuts.size };
}

/**
 * The ground that car lanes cover, cell by cell (a bit each, with a margin round them): most of the hundreds of
 * thousands of points this pass asks about are nowhere near one, and need no look at the streets around them.
 */
function laneMap(graph) {
  const { vx, vz, edgeV0, edgeCount } = graph;
  const CELL = 2;
  const R = LANE_HALF + SIDE_HALF + 0.3; // (a mark every two metres of a lane)
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (let i = 0; i < vx.length; i++) {
    x0 = Math.min(x0, vx[i]);
    x1 = Math.max(x1, vx[i]);
    z0 = Math.min(z0, vz[i]);
    z1 = Math.max(z1, vz[i]);
  }
  if (!(x1 >= x0)) return null;
  x0 -= 40;
  z0 -= 40;
  const cols = Math.ceil((x1 + 40 - x0) / CELL);
  const rows = Math.ceil((z1 + 40 - z0) / CELL);
  const bits = new Uint32Array(Math.ceil((cols * rows) / 32));
  const lanes = new Float32Array(16);
  for (let e = 0; e < edgeCount; e++) {
    if ((graph.edgeFlags[e] & (EDGE.TUNNEL | EDGE.WALK)) !== 0) continue;
    let n = 0;
    for (let dir = 0; dir < 2; dir++) for (let i = 0, m = graph.carLanes(2 * e + dir); i < m && n < 16; i++) lanes[n++] = (dir === 0 ? 1 : -1) * graph.laneOffset(2 * e + dir, i);
    if (n === 0) continue;
    for (let v = edgeV0[e], v1 = edgeV0[e + 1] - 1; v < v1; v++) {
      const dx = vx[v + 1] - vx[v];
      const dz = vz[v + 1] - vz[v];
      const l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      const steps = Math.ceil(l / 2);
      for (let k = 0; k <= steps; k++) {
        for (let i = 0; i < n; i++) {
          const x = vx[v] + (dx * k) / steps - (dz / l) * lanes[i];
          const z = vz[v] + (dz * k) / steps + (dx / l) * lanes[i];
          for (let r = Math.floor((z - R - z0) / CELL), r1 = Math.floor((z + R - z0) / CELL); r <= r1; r++) {
            for (let c = Math.floor((x - R - x0) / CELL), c1 = Math.floor((x + R - x0) / CELL); c <= c1; c++) {
              const q = r * cols + c;
              if (q >= 0) bits[q >> 5] |= 1 << (q & 31);
            }
          }
        }
      }
    }
  }
  /** May there be a lane within its half width (and the room beside it) of this point? */
  return (x, z) => {
    const c = Math.floor((x - x0) / CELL);
    const r = Math.floor((z - z0) / CELL);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
    const q = r * cols + c;
    return (bits[q >> 5] & (1 << (q & 31))) !== 0;
  };
}

/** The curves that cars drive from lane to lane across the junctions, node by node, made when somebody asks. */
export class Turns {
  constructor(graph) {
    this.g = graph;
    this.of = new Map();
    this.conn = createConnection();
    this.p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
    this.near = new Int32Array(16);
  }

  /** Is a point beside edge `e` on the way of a car that turns (or goes straight on) at one of the nodes round it? */
  at(x, z, e) {
    const g = this.g;
    const nodes = this.near;
    let n = 0;
    nodes[n++] = g.edgeA[e];
    nodes[n++] = g.edgeB[e];
    // the nodes a few metres off belong to the same junction
    for (let k = 0; k < 2; k++) {
      const c = nodes[k];
      for (let p = g.nodeAdj0[c]; p < g.nodeAdj0[c + 1] && n < 16; p++) {
        const o = g.adj[p];
        if (o >> 1 === e || g.edgeLen[o >> 1] > TURN_FAR || !((g.deFlags[o] | g.deFlags[o ^ 1]) & DE.DRIVE)) continue;
        nodes[n++] = g.endNode(o);
      }
    }
    for (let k = 0; k < n; k++) {
      const c = nodes[k];
      const dx = g.nodeX[c] - x;
      const dz = g.nodeZ[c] - z;
      if (dx * dx + dz * dz > TURN_FAR * TURN_FAR) continue;
      const P = this.points(c);
      for (let i = 0; i < P.length; i += 2) {
        const ax = P[i] - x;
        const az = P[i + 1] - z;
        if (ax * ax + az * az < TURN_HALF * TURN_HALF) return true;
      }
    }
    return false;
  }

  /** Points of all curves across node `c`, one every metre. */
  points(c) {
    let P = this.of.get(c);
    if (P) return P;
    const g = this.g;
    const out = [];
    for (let p = g.nodeAdj0[c]; p < g.nodeAdj0[c + 1]; p++) {
      const inc = g.adj[p] ^ 1;
      const m = this.lanes(inc);
      for (let i = 0; i < m; i++) {
        for (let q = g.nodeAdj0[c]; q < g.nodeAdj0[c + 1]; q++) {
          const o = g.adj[q];
          if (o === (inc ^ 1) || this.lanes(o) === 0 || !((g.lanesToward(inc, o) >> i) & 1)) continue;
          g.connectLanes(inc, i, o, g.laneInto(inc, i, o), this.conn);
          for (let d = 0; d < this.conn.length + 1; d += 1) {
            g.sampleConnection(this.conn, Math.min(d, this.conn.length), this.p);
            out.push(this.p.x, this.p.z);
          }
        }
      }
    }
    P = Float32Array.from(out);
    this.of.set(c, P);
    return P;
  }

  /** Lanes of a street with traffic on `de` (not of a yard or a lane shared with people). */
  lanes(de) {
    const g = this.g;
    return (g.deFlags[de] & DE.DRIVE) && !(g.edgeFlags[de >> 1] & (EDGE.TUNNEL | EDGE.WALK)) ? g.deLanes[de] : 0;
  }
}

/** Footways that run along inside a car lane: edge -> metres to the right of its line (a -> b) where they are clear of it. */
function shifts(g, graph, walk, near) {
  const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
  const moved = new Map();
  /** Points of the line, moved by `d`, that are closer than `half` to the middle of a lane along it, one every `step` m. */
  const count = (e, d, half, step) => {
    let n = 0;
    for (let s = 1; s < g.edgeLen[e] - 1; s += step) {
      walk.sample(walkLane(e, 0, 0), s, d, p, 0);
      if (inLanes(graph, p.x, p.z, e, near, half, p.hx, p.hz)) n++;
    }
    return n;
  };
  for (let e = 0; e < g.edgeCount; e++) {
    if (!(g.edgeFlags[e] & EDGE.WALK) || g.edgeFlags[e] & EDGE.CROSSING || g.edgeLen[e] < 4) continue;
    if (graph.carLanes(2 * e) + graph.carLanes(2 * e + 1) > 0) continue;
    if (count(e, 0, LANE_HALF, 4) < g.edgeLen[e] * 0.05) continue;
    const n = count(e, 0, LANE_HALF, 1.5);
    if (n < 2 || n < g.edgeLen[e] * 0.2) continue;
    let best = 0;
    let least = n;
    for (let d = 0.25; d <= SHIFT_MAX && least > 0; d += 0.25) {
      for (let k = 1; k >= -1 && least > 0; k -= 2) {
        const m = count(e, d * k, LANE_HALF + SIDE_HALF, 1.5);
        if (m < least) {
          least = m;
          best = d * k;
        }
      }
    }
    if (best !== 0) moved.set(e, best);
  }
  return moved;
}

/** For every walk lane whose waiting place at a crossing is on the way of a tram or a car: how far back it is clear. */
function holds(g, graph, walk, rails) {
  const options = new Int32Array(64);
  const kinds = new Uint8Array(64);
  const near = new Int32Array(256);
  const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
  const st = createWalkStep();
  const wds = [];
  const ds = [];
  const busy = (x, z, e) => (rails !== null && onTrack(rails, x, z, near)) || inLanes(graph, x, z, e, near) || graph.turns.at(x, z, e);
  for (let e = 0; e < g.edgeCount; e++) {
    const len = g.edgeLen[e];
    if (len < 4) continue;
    for (let side = 0; side < 3; side++) {
      // (a crossing drawn as a footway is on the roadway from end to end)
      if (!walk.walkable(e, side) || (side === 0 && g.edgeFlags[e] & EDGE.CROSSING)) continue;
      for (let dir = 0; dir < 2; dir++) {
        const wd = walkLane(e, side, dir);
        const n = walk.options(wd, options, null, STEP_COST, kinds);
        let d = 0;
        for (let k = 0; k < n; k++) {
          // (round a corner as well: where two pavements meet on paper is often still out in the turn, and a yard entry
          // goes on over the pavement it leads to, to the middle of the street; not from one path into another)
          if (kinds[k] === 0 && side === 0 && wdSide(options[k]) === 0) continue;
          walk.step(wd, options[k], st);
          if (busy(st.x0, st.z0, e)) d = d > 0 ? Math.min(d, len - st.sEnd) : Math.max(0.1, len - st.sEnd);
        }
        if (d === 0) continue;
        for (const end = Math.min(d + HOLD_MAX, len * 0.9); d < end; d += 0.5) {
          walk.sample(wd, len - d, 0, p, 0);
          if (busy(p.x, p.z, e)) continue;
          wds.push(wd);
          ds.push(d + 0.2);
          break;
        }
      }
    }
  }
  return { wd: Int32Array.from(wds), d: Float32Array.from(ds) };
}

/**
 * What is left of the ground `lo`..`hi` (metres to the right of a -> b) people use round the line of a footway where
 * car lanes run beside it, all along it. The crowd measures that ground once, at a few points of the middle of the line,
 * on the paving alone; a short footway round a corner reached 3 m out into the street at its end. Changes `band`.
 * @param {{lo: number, hi: number}} band
 */
export function clearOfLanes(g, walk, wd, band, near) {
  const p = _side;
  const len = g.edgeLen[wdEdge(wd)];
  const e = wdEdge(wd);
  for (let s = Math.min(1, len / 2); s < len; s += 2.5) {
    for (let k = 0; k < 2; k++) {
      while (band.hi - band.lo > 0.6) {
        walk.sample(wd, s, k === 0 ? band.lo : band.hi, p, 0);
        if (!inLanes(g, p.x, p.z, e, near, LANE_HALF, p.hx, p.hz)) break;
        if (k === 0) band.lo += 0.3;
        else band.hi -= 0.3;
      }
    }
  }
}
const _side = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };

/**
 * The pavements that reach onto the way of a tram that runs along them (a crossing goes over the tracks at its full
 * width): half of the width people can use round their walking line.
 */
function bands(g, walk, rails, moved) {
  const near = new Int32Array(256);
  const p = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
  const ids = [];
  const half = [];
  for (let e = 0; e < g.edgeCount; e++) {
    if (g.edgeSl[e] <= 0 && g.edgeSr[e] <= 0 && !(g.edgeFlags[e] & EDGE.WALK)) continue;
    const len = g.edgeLen[e];
    const a = g.edgeA[e];
    const b = g.edgeB[e];
    if (moved.has(e)) {
      ids.push(e * 3);
      half.push(SIDE_HALF);
      continue;
    }
    if (rails === null || rails.edgesInRadius((g.nodeX[a] + g.nodeX[b]) / 2, (g.nodeZ[a] + g.nodeZ[b]) / 2, len / 2 + 14, near, 0) === 0) continue;
    for (let side = 0; side < 3; side++) {
      if (!walk.walkable(e, side)) continue;
      const wd = walkLane(e, side, 0);
      const full = walk.halfWidth(wd);
      let h = full;
      for (let s = Math.min(1, len / 2); s < len && h > 0.5; s += 2) {
        while (h > 0.5) {
          walk.sample(wd, s, h, p, 0);
          let hit = onTrack(rails, p.x, p.z, near, p.hx, p.hz);
          if (!hit) {
            walk.sample(wd, s, -h, p, 0);
            hit = onTrack(rails, p.x, p.z, near, p.hx, p.hz);
          }
          if (!hit) break;
          h -= 0.25;
        }
      }
      if (h === full) continue;
      ids.push(e * 3 + side);
      half.push(Math.max(0.5, h));
    }
  }
  return { id: Int32Array.from(ids), half: Float32Array.from(half) };
}

/** Is a point on the way of a tram (one that runs along (hx, hz), when that is given)? */
function onTrack(g, x, z, near, hx = 0, hz = 0) {
  const n = g.edgesInRadius(x, z, TRAM_HALF, near, 0);
  for (let k = 0; k < n; k++) {
    const e = near[k];
    for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
      const dx = g.vx[v + 1] - g.vx[v];
      const dz = g.vz[v + 1] - g.vz[v];
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-4) continue;
      const c = dx * hx + dz * hz;
      if ((hx !== 0 || hz !== 0) && c * c < 0.64 * l2) continue;
      let t = ((x - g.vx[v]) * dx + (z - g.vz[v]) * dz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      if (Math.hypot(x - g.vx[v] - dx * t, z - g.vz[v] - dz * t) < TRAM_HALF) return true;
    }
  }
  return false;
}

/** Do two edges share a node? */
function joined(g, a, b) {
  const p = g.edgeA[a];
  const q = g.edgeB[a];
  return p === g.edgeA[b] || p === g.edgeB[b] || q === g.edgeA[b] || q === g.edgeB[b];
}

/**
 * Is a point in a car lane of a street on the same level as edge `self` (not a yard or a lane shared with people)?
 * `half`: how close to the middle of the lane; (hx, hz): only lanes that run along this way.
 */
export function inLanes(g, x, z, self, near, half = LANE_HALF, hx = 0, hz = 0) {
  if (g.laneMap && !g.laneMap(x, z)) return false;
  const n = g.edgesInRadius(x, z, 14, near, 1);
  for (let k = 0; k < n; k++) {
    const e = near[k];
    // (on the deck of a bridge over or under it, not on the ramp it joins)
    if (g.edgeBridge[e] !== g.edgeBridge[self] && !joined(g, e, self)) continue;
    if ((g.edgeFlags[e] & (EDGE.TUNNEL | EDGE.WALK)) !== 0) continue;
    const m0 = g.carLanes(2 * e);
    const m1 = g.carLanes(2 * e + 1);
    if (m0 + m1 === 0) continue;
    for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
      const dx = g.vx[v + 1] - g.vx[v];
      const dz = g.vz[v + 1] - g.vz[v];
      const l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      const c = dx * hx + dz * hz;
      if ((hx !== 0 || hz !== 0) && c * c < 0.64 * l * l) continue;
      const at = ((x - g.vx[v]) * dx + (z - g.vz[v]) * dz) / l;
      if (at < 0 || at > l) continue;
      const lat = ((z - g.vz[v]) * dx - (x - g.vx[v]) * dz) / l;
      for (let i = 0; i < m0; i++) if (Math.abs(lat - g.laneOffset(2 * e, i)) < half) return true;
      for (let i = 0; i < m1; i++) if (Math.abs(lat + g.laneOffset(2 * e + 1, i)) < half) return true;
    }
  }
  return false;
}
