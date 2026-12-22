/**
 * `Signals`: the state of every traffic light as a pure function of time, from the phase plans that
 * `buildSignals` (build.js) made for the signalled junctions and crossings.
 *
 * ```js
 * const sig = ctx.world.nav.signals;
 * sig.vehicle(de)        // LIGHT.NONE | GREEN | AMBER | RED | RED_AMBER for a vehicle arriving on `de`
 * sig.pedestrian(key)    // WALK.NONE | GO | FLASH | STOP for a pedestrian crossing the carriageway `key`
 * sig.untilGreen(de)     // seconds; 0 while green
 * ```
 * `de` is the directed edge on which the vehicle ARRIVES at the lights (it stops at `graph.stopS(de)`).
 * `key` is the directed street edge that arrives at the node along the carriageway being crossed
 * (`WalkStep.key`); the pedestrian light is green while the vehicles of that carriageway have red.
 *
 * Time is `signals.time`, seconds; the nav system advances it with the simulation (it starts from the clock
 * of the city, so the same place at the same time of day shows the same lights). Every query also accepts an
 * explicit time, which makes the plan testable.
 */
import { LIGHT, WALK, AMBER_S, ALL_RED_S, RED_AMBER_S, WALK_FLASH_S } from './const.js';

const _edges = new Int32Array(512);

export class Signals {
  /** @param {import('./graph.js').NavGraph} graph the street graph (its `signals` data) */
  constructor(graph) {
    this.graph = graph;
    /** The plans: see `buildSignals`. */
    this.data = graph.signals;
    /** Number of controllers. */
    this.count = this.data ? this.data.count : 0;
    /** Simulation time of the lights, seconds. */
    this.time = 0;
  }

  /** Controller at the end node of a directed edge, -1 when there are no lights. */
  controller(de) {
    return this.data.deCtl[de];
  }

  /** True when a vehicle arriving on `de` faces lights. */
  controls(de) {
    return this.data.deGroup[de] !== 255;
  }

  /**
   * True for a link inside a signalled junction drawn as several nodes: no light of its own; who is on it has
   * passed the stop line of an approach and clears the junction.
   */
  inner(de) {
    const a = this.data.deInner;
    return a !== undefined && a[de] === 1;
  }

  /**
   * Light a vehicle arriving on `de` sees.
   * @param {number} de @param {number} [t] seconds (default: now)
   * @returns {number} `LIGHT.*`; `LIGHT.NONE` (0) when no lights apply to this approach
   */
  vehicle(de, t = this.time) {
    const d = this.data;
    const g = d.deGroup[de];
    if (g === 255) return LIGHT.NONE;
    const c = d.deCtl[de];
    const cyc = d.cycle[c];
    const i = d.phase0[c] + g;
    let rel = (t - d.offset[c] - d.phStart[i]) % cyc;
    if (rel < 0) rel += cyc;
    const green = d.phGreen[i];
    if (rel < green) return LIGHT.GREEN;
    if (rel < green + AMBER_S) return LIGHT.AMBER;
    if (rel >= cyc - RED_AMBER_S) return LIGHT.RED_AMBER;
    return LIGHT.RED;
  }

  /**
   * Seconds until a vehicle arriving on `de` gets green (0 while it is green, 0 without lights).
   * @param {number} de @param {number} [t]
   */
  untilGreen(de, t = this.time) {
    const d = this.data;
    const g = d.deGroup[de];
    if (g === 255) return 0;
    const c = d.deCtl[de];
    const cyc = d.cycle[c];
    const i = d.phase0[c] + g;
    let rel = (t - d.offset[c] - d.phStart[i]) % cyc;
    if (rel < 0) rel += cyc;
    return rel < d.phGreen[i] ? 0 : cyc - rel;
  }

  /** The share of the cycle in which the approach `de` has green (1 without lights). */
  greenShare(de) {
    const d = this.data;
    const g = d.deGroup[de];
    if (g === 255) return 1;
    const c = d.deCtl[de];
    return d.phGreen[d.phase0[c] + g] / d.cycle[c];
  }

  /**
   * Seconds of green left for a vehicle arriving on `de` (0 when it is not green, Infinity without lights).
   * @param {number} de @param {number} [t]
   */
  greenLeft(de, t = this.time) {
    const d = this.data;
    const g = d.deGroup[de];
    if (g === 255) return Infinity;
    const c = d.deCtl[de];
    const cyc = d.cycle[c];
    const i = d.phase0[c] + g;
    let rel = (t - d.offset[c] - d.phStart[i]) % cyc;
    if (rel < 0) rel += cyc;
    return rel < d.phGreen[i] ? d.phGreen[i] - rel : 0;
  }

  /**
   * Light a pedestrian sees who wants to cross the carriageway `key` (`WalkStep.key`).
   * @param {number} key @param {number} [t]
   * @returns {number} `WALK.*`: GO, FLASH (the last seconds: finish, do not start), STOP; `WALK.NONE` (0) when
   *   the crossing has no lights
   */
  pedestrian(key, t = this.time) {
    const d = this.data;
    if (key < 0) return WALK.NONE;
    const g = d.deLeg[key];
    if (g === 255) return WALK.NONE;
    const c = d.deCtl[key];
    const cyc = d.cycle[c];
    const i = d.phase0[c] + g;
    let rel = (t - d.offset[c] - d.phStart[i]) % cyc;
    if (rel < 0) rel += cyc;
    if (rel < d.phGreen[i] + AMBER_S + ALL_RED_S) return WALK.STOP;
    const end = cyc - ALL_RED_S;
    if (rel < end - WALK_FLASH_S) return WALK.GO;
    if (rel < end) return WALK.FLASH;
    return WALK.STOP;
  }

  /**
   * Seconds of walking time left on the crossing `key` (the countdown shown on Nevsky), 0 when not green.
   * @param {number} key @param {number} [t]
   */
  walkLeft(key, t = this.time) {
    const d = this.data;
    if (key < 0) return 0;
    const g = d.deLeg[key];
    if (g === 255) return 0;
    const c = d.deCtl[key];
    const cyc = d.cycle[c];
    const i = d.phase0[c] + g;
    let rel = (t - d.offset[c] - d.phStart[i]) % cyc;
    if (rel < 0) rel += cyc;
    if (rel < d.phGreen[i] + AMBER_S + ALL_RED_S) return 0;
    return Math.max(0, cyc - ALL_RED_S - rel);
  }

  /**
   * The approach a traffic-light head controls: for the system that draws the heads. A `signal` prop stands
   * at the right-hand kerb of the traffic it controls and has the bearing `d` of that traffic.
   * @param {number} x world @param {number} z world
   * @param {number} bearingDeg compass bearing in which the controlled traffic travels
   * @param {number} [maxDist] metres between the head and the controlled node, default 40
   * @returns {number} directed edge to pass to `vehicle()`, -1 when no controlled approach matches
   */
  approachAt(x, z, bearingDeg, maxDist = 40) {
    const g = this.graph;
    const d = this.data;
    const n = g.edgesInRadius(x, z, maxDist, _edges, 1);
    const br = (bearingDeg * Math.PI) / 180;
    const hx = Math.sin(br);
    const hz = -Math.cos(br);
    let best = -1;
    let bestScore = Infinity;
    for (let k = 0; k < n; k++) {
      for (let dir = 0; dir < 2; dir++) {
        const de = _edges[k] * 2 + dir;
        if (d.deGroup[de] === 255) continue;
        // heading on arrival
        const ax = -g.deDirX[de ^ 1];
        const az = -g.deDirZ[de ^ 1];
        const dot = ax * hx + az * hz;
        if (dot < 0.64) continue; // more than 50 degrees off
        const node = g.endNode(de);
        const dist = Math.hypot(g.nodeX[node] - x, g.nodeZ[node] - z);
        if (dist > maxDist) continue;
        const score = dist + (1 - dot) * 30;
        if (score < bestScore) {
          bestScore = score;
          best = de;
        }
      }
    }
    return best;
  }

  /**
   * The crossing a pedestrian light belongs to: the key of the carriageway whose bearing matches, at the
   * nearest controlled node.
   * @param {number} x world @param {number} z world
   * @param {number} roadBearingDeg bearing of the road that is crossed (as in the `crossing` prop, 0..180)
   * @param {number} [maxDist] default 25
   * @returns {number} key for `pedestrian()`, -1 when none
   */
  crossingAt(x, z, roadBearingDeg, maxDist = 25) {
    const g = this.graph;
    const d = this.data;
    const n = g.edgesInRadius(x, z, maxDist, _edges, 1);
    const br = (roadBearingDeg * Math.PI) / 180;
    const hx = Math.sin(br);
    const hz = -Math.cos(br);
    let best = -1;
    let bestScore = Infinity;
    for (let k = 0; k < n; k++) {
      for (let dir = 0; dir < 2; dir++) {
        const de = _edges[k] * 2 + dir;
        if (d.deLeg[de] === 255) continue;
        const dot = Math.abs(g.deDirX[de ^ 1] * hx + g.deDirZ[de ^ 1] * hz);
        if (dot < 0.64) continue;
        const node = g.endNode(de);
        const dist = Math.hypot(g.nodeX[node] - x, g.nodeZ[node] - z);
        if (dist > maxDist) continue;
        const score = dist + (1 - dot) * 20;
        if (score < bestScore) {
          bestScore = score;
          best = de;
        }
      }
    }
    return best;
  }
}
