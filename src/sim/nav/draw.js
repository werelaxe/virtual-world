/**
 * Drawbridges for everything that drives: where the barrier of each draw span cuts the lanes of a graph, which
 * spans are closed right now, and how long the queue before a barrier should be (docs/style/life.md 3.4
 * "Night", 10.4).
 *
 * The timetable and the place of every lifting part come from `src/world/bridges/schedule.js` (a pure module):
 * `DRAW_SPANS` = `[{ name, x0, z0, x1, z1, hw, leaves }]`, the axis of the lifting part pivot to pivot (one
 * leaf: pivot to free end) in world metres with its half-width, and `drawClosed(name, hours, dayOfYear)`: true
 * from five minutes before the leaves start to rise until they are down again. The barriers stand
 * `GATE_AHEAD` metres before each end of that axis (the same 14 m as `BARRIER_AHEAD` of the bridge models), so
 * the closed zone of a span is the axis lengthened by that much at both ends.
 *
 * ```js
 * const draw = ctx.world.nav.draw;                 // DrawGates
 * draw.setClock(env.time, env.dayOfYear, ctx.world.bridges);   // every frame (the nav system does it)
 * const t = draw.streets;                          // DrawTable of the street graph (draw.tram: the tram graph)
 * const b = t.gateB[de];                           // span whose barrier stands on directed edge `de`, or -1
 * if (b >= 0 && draw.closed[b]) stopAt(t.gateS[de]);   // the stop line, metres along `de` (front of the mover)
 * t.spanB[de], t.spanS0[de], t.spanS1[de];         // the lifting part itself along `de` (nothing may stand there)
 * t.leadGate[de];                                  // the gate edge this edge leads to and nowhere else, or -1
 * draw.queueShare(b);                              // how full the queue before a barrier of span b is now, 0..1
 * ```
 * While a span is closed the routers skip its gate edges (`Router.blocked`), so a route goes over a bridge that
 * is down. In winter (December to early April) `drawClosed` is never true and nothing here does anything.
 *
 * A pure module: no three.js, no DOM.
 */
import * as schedule from '../../world/bridges/schedule.js';

/** How far before the pivot (and beyond the free end of a single leaf) the barrier stands, metres. */
export const GATE_AHEAD = 14;
/** The stop line before the barrier, metres. */
export const GATE_STOP = 2.5;
/** Sideways slack when deciding whether a lane runs over a span, metres. */
const SIDE = 2;

/**
 * @typedef {Object} DrawTable the barriers of the draw spans on one graph, per directed edge
 * @property {Int8Array} gateB span index of the barrier that stands on the edge (-1 none)
 * @property {Float32Array} gateS the stop line before it, metres along the edge
 * @property {Int8Array} spanB span index when the edge runs over a lifting part (-1 none)
 * @property {Float32Array} spanS0 where the lifting part begins along the edge @property {Float32Array} spanS1
 *   where it ends
 * @property {Int32Array} leadGate the directed edge with the barrier this edge leads to and nowhere else (the
 *   gate edge itself and the chain of edges between the last junction and the bridge), -1 otherwise
 * @property {Float32Array} leadDist for an edge of such a chain: metres from its END to the stop line
 * @property {number[][]} gates per span: the directed edges with a barrier
 * @property {number[]} gateList every directed edge with a barrier
 * @property {number[][]} chains per entry of `gateList`: the gate edge, then the edges that lead to it, nearest
 *   first
 * @property {number[]} room per entry of `gateList`: cars that fit before the stop line (on the chain, 7 m each)
 * @property {Uint8Array} blocked 1 while the edge has the barrier of a closed span (shared with the router)
 */

const _p = { x: 0, y: 0, z: 0, hx: 0, hz: 0 };

export class DrawGates {
  /**
   * @param {{streets?: Object, tram?: Object}} graphs `NavGraph`s (either may be missing or empty)
   * @param {Object} [opts]
   * @param {Array} [opts.spans] the lifting parts (default: `DRAW_SPANS` of the schedule module)
   * @param {(name: string, hours: number, day: number) => boolean} [opts.closedAt] default: `drawClosed`
   * @param {Object} [opts.times] opening windows by name (default: `DRAW_TIMES`), for the length of the queue
   */
  constructor(graphs = {}, opts = {}) {
    /** The lifting parts, as in the schedule module. */
    this.spans = (opts.spans || schedule.DRAW_SPANS || []).filter((s) => s && typeof s.name === 'string' && Number.isFinite(s.x0 + s.z0 + s.x1 + s.z1 + s.hw));
    this.closedAt = opts.closedAt || (typeof schedule.drawClosed === 'function' ? schedule.drawClosed : () => false);
    this.times = opts.times || schedule.DRAW_TIMES || {};
    this.ahead = typeof schedule.CLOSE_AHEAD === 'number' ? schedule.CLOSE_AHEAD : 5 / 60;
    const n = this.spans.length;
    /** Per span: 1 while nobody may enter it. */
    this.closed = new Uint8Array(n);
    /** Per span: minutes since the barriers came down (0 when open). */
    this.since = new Float32Array(n);
    /** Per span: minutes until they lift again (0 when open). */
    this.until = new Float32Array(n);
    /** True while any span is closed. */
    this.any = false;
    /** Bumped whenever a span closes or opens. */
    this.version = 0;
    this._index = new Map(this.spans.map((s, i) => [s.name, i]));
    /** Per span: the hour its barriers were seen to come down (-1: it was closed when first asked). */
    this._downAt = new Float64Array(n).fill(-1);
    this._asked = false;
    /** @type {DrawTable|null} */
    this.streets = graphs.streets && graphs.streets.edgeCount > 0 ? this._scan(graphs.streets) : null;
    /** @type {DrawTable|null} */
    this.tram = graphs.tram && graphs.tram.edgeCount > 0 ? this._scan(graphs.tram) : null;
  }

  /** Index of a span by the name of its bridge (-1 none). */
  indexOf(name) {
    const i = this._index.get(name);
    return i === undefined ? -1 : i;
  }

  /**
   * Set the clock: which spans are closed now. `bridges` (`ctx.world.bridges`) is asked when it offers
   * `closed(name)`, so that everything in the city agrees; otherwise the timetable decides.
   * @param {number} hours local time 0..24 @param {number} day day of the year 1..365
   * @param {{closed?: (name: string) => boolean}|null} [bridges]
   */
  setClock(hours, day, bridges = null) {
    const ask = bridges && typeof bridges.closed === 'function' ? bridges : null;
    let any = false;
    let changed = false;
    const h = ((hours % 24) + 24) % 24;
    for (let i = 0; i < this.spans.length; i++) {
      const name = this.spans[i].name;
      let c = false;
      try {
        c = ask ? !!ask.closed(name) : !!this.closedAt(name, hours, day);
      } catch {
        c = false;
      }
      if (c) {
        any = true;
        if (!this.closed[i]) this._downAt[i] = this._asked ? h : -1;
        // where in its window: for the queue (off the timetable: by when the barriers were seen to come down)
        let since = this._downAt[i] >= 0 ? Math.min(30, ((h - this._downAt[i] + 24) % 24) * 60) : 30;
        let until = 30;
        const w = this.times[name];
        if (w) {
          for (let k = 0; k < w.length; k++) {
            const a = w[k][0] - this.ahead;
            if (h >= a && h < w[k][1]) {
              since = (h - a) * 60;
              until = (w[k][1] - h) * 60;
            }
          }
        }
        this.since[i] = since;
        this.until[i] = until;
      } else this.since[i] = this.until[i] = 0;
      if ((this.closed[i] !== 0) !== c) {
        this.closed[i] = c ? 1 : 0;
        changed = true;
      }
    }
    this.any = any;
    this._asked = true;
    if (changed) {
      this.version++;
      for (const t of [this.streets, this.tram]) {
        if (!t) continue;
        for (let i = 0; i < t.gates.length; i++) for (const de of t.gates[i]) t.blocked[de] = this.closed[i];
      }
    }
  }

  /**
   * Cars that wait before one barrier of span `b` now, as a share 0..1 of what the approach holds (life.md 3.4:
   * 20-60 cars per approach before the closing in the middle of the night and before the bridges come down):
   * the queue of those who just missed it stands at once, thins out as they give up and drive round, and
   * builds again in the last half hour.
   */
  queueShare(b) {
    if (!this.closed[b]) return 0;
    const m = this.since[b];
    const r = this.until[b];
    const missed = Math.min(1, 0.35 + m / 8) * (m < 15 ? 1 : Math.max(0.3, 1 - (m - 15) / 30));
    const back = Math.max(0, 1 - r / 30);
    return Math.max(missed, back);
  }

  /**
   * Is a point of the world on the lifting part of a closed span (or of any span when `any`)? For tests and
   * for whoever must keep off it. Returns the span index or -1.
   */
  spanAt(x, z, any = false) {
    for (let i = 0; i < this.spans.length; i++) {
      if (!any && !this.closed[i]) continue;
      const s = this.spans[i];
      const ax = s.x1 - s.x0;
      const az = s.z1 - s.z0;
      const L = Math.hypot(ax, az) || 1;
      const al = ((x - s.x0) * ax + (z - s.z0) * az) / L;
      if (al < 0 || al > L) continue;
      const lt = Math.abs(((x - s.x0) * az - (z - s.z0) * ax) / L);
      if (lt <= s.hw) return i;
    }
    return -1;
  }

  /** Where the barriers cut the lanes of one graph. */
  _scan(g) {
    const D = g.edgeCount * 2;
    /** @type {DrawTable} */
    const t = {
      gateB: new Int8Array(D).fill(-1),
      gateS: new Float32Array(D),
      spanB: new Int8Array(D).fill(-1),
      spanS0: new Float32Array(D),
      spanS1: new Float32Array(D),
      leadGate: new Int32Array(D).fill(-1),
      leadDist: new Float32Array(D),
      gates: this.spans.map(() => []),
      gateList: [],
      chains: [],
      room: [],
      blocked: new Uint8Array(D),
    };
    for (let i = 0; i < this.spans.length; i++) {
      const sp = this.spans[i];
      const ax = sp.x1 - sp.x0;
      const az = sp.z1 - sp.z0;
      const L = Math.hypot(ax, az);
      if (!(L > 1)) continue;
      const ux = ax / L;
      const uz = az / L;
      const mx = (sp.x0 + sp.x1) / 2;
      const mz = (sp.z0 + sp.z1) / 2;
      const reach = L / 2 + GATE_AHEAD + sp.hw + 4;
      for (let e = 0; e < g.edgeCount; e++) {
        // a cheap reject: the chord of the edge against the circle round the span
        const a = g.startNode(2 * e);
        const b = g.endNode(2 * e);
        const len = g.edgeLen[e];
        const cx = (g.nodeX[a] + g.nodeX[b]) / 2 - mx;
        const cz = (g.nodeZ[a] + g.nodeZ[b]) / 2 - mz;
        const r = len / 2 + reach;
        if (cx * cx + cz * cz > r * r) continue;
        for (let dir = 0; dir < 2; dir++) {
          const de = 2 * e + dir;
          if (!g.deLanes[de]) continue;
          let enter = -1;
          let s0 = -1;
          let s1 = -1;
          let wasIn = false;
          for (let s = 0; ; s += 1) {
            const at = s < len ? s : len;
            g.sample(de, at, 0, _p, 0);
            const dx = _p.x - sp.x0;
            const dz = _p.z - sp.z0;
            const al = dx * ux + dz * uz;
            const lt = Math.abs(dx * uz - dz * ux);
            const side = lt <= sp.hw + SIDE;
            const inZone = side && al >= -GATE_AHEAD && al <= L + GATE_AHEAD;
            if (inZone && !wasIn && enter < 0 && at > 0) enter = at;
            if (at === 0) wasIn = inZone;
            else if (!inZone) wasIn = false;
            else wasIn = true;
            if (side && al >= 0 && al <= L) {
              if (s0 < 0) s0 = at;
              s1 = at;
            }
            if (at >= len) break;
          }
          if (s0 >= 0) {
            t.spanB[de] = i;
            t.spanS0[de] = s0;
            t.spanS1[de] = s1;
          }
          // a barrier only where the lane goes on over the lifting part (not a lane that merely passes its end)
          if (enter >= 0 && (s0 >= 0 || this._leadsOnto(g, de, sp, ux, uz, L))) {
            t.gateB[de] = i;
            t.gateS[de] = Math.max(0, enter - GATE_STOP);
            t.gates[i].push(de);
          }
        }
      }
      // the edges from which there is no way but to the barrier
      for (const gate of t.gates[i]) {
        const chain = [gate];
        t.leadGate[gate] = gate;
        let room = (g.deLanes[gate] * Math.max(0, t.gateS[gate] - g.laneStart(gate) - 1)) / 7;
        let de = gate;
        let dist = t.gateS[gate];
        for (let hop = 0; hop < 6; hop++) {
          const node = g.startNode(de);
          let prev = -1;
          let ins = 0;
          let outs = 0;
          for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
            const o = g.adj[p];
            if (g.deLanes[o] && o !== (de ^ 1)) outs++;
            if (g.deLanes[o ^ 1] && (o ^ 1) !== (de ^ 1)) {
              ins++;
              prev = o ^ 1;
            }
          }
          // (outs counts `de` itself: one way out, one way in: a chain)
          if (outs !== 1 || ins !== 1 || prev < 0 || t.leadGate[prev] >= 0) break;
          t.leadGate[prev] = gate;
          t.leadDist[prev] = dist;
          chain.push(prev);
          room += (g.deLanes[prev] * Math.max(0, g.laneEnd(prev) - g.laneStart(prev))) / 7;
          dist += g.edgeLen[prev >> 1];
          de = prev;
        }
        t.gateList.push(gate);
        t.chains.push(chain);
        t.room.push(Math.floor(room));
      }
    }
    return t;
  }

  /** Does the straight way on from the end of `de` run over the lifting part of `sp` within a short distance? */
  _leadsOnto(g, de, sp, ux, uz, L) {
    let cur = de;
    let left = 80;
    for (let hop = 0; hop < 4 && left > 0; hop++) {
      const node = g.endNode(cur);
      let best = -1;
      let bestT = Infinity;
      for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
        const o = g.adj[p];
        if (o === (cur ^ 1) || !g.deLanes[o]) continue;
        const turn = Math.abs(g.turn(cur, o));
        if (turn < bestT) {
          bestT = turn;
          best = o;
        }
      }
      if (best < 0 || bestT > 0.6) return false;
      const len = g.edgeLen[best >> 1];
      for (let s = 0; s <= Math.min(len, left); s += 2) {
        g.sample(best, s, 0, _p, 0);
        const dx = _p.x - sp.x0;
        const dz = _p.z - sp.z0;
        const al = dx * ux + dz * uz;
        if (al >= 0 && al <= L && Math.abs(dx * uz - dz * ux) <= sp.hw + SIDE) return true;
      }
      left -= len;
      cur = best;
    }
    return false;
  }
}
