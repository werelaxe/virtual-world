/**
 * Walkers who cross a carriageway where the walk graph has no crossing: a pavement line that runs over the mouth
 * of a side street, a mapped path that comes out on a road. They hold no crossing key, so the rules of the
 * crossings do not know them and cars drove through them. `OnRoad` finds them by where they stand, a tenth of the
 * crowd a step, for the last guard of the cars and the buses (`_gatherWalkers`, `_walkerGap`).
 *
 * People who walk ALONG a lane (a footway mapped inside the carriageway the city data draws) are left out: every
 * car behind them would crawl at their pace.
 *
 * ```js
 * const road = new OnRoad(nav.streets);
 * road.scan(crowd, cx, cz, r2);   // once a step
 * if (crowd.key1[i] < 0 && road.on(i)) ...
 * ```
 */
/** Steps it takes to look at the whole crowd once (a walker makes less than half a metre meanwhile). */
const TURNS = 10;
/** Half the width a body needs in its lane, and the reach towards somebody about to step into it, metres. */
const IN_LANE = 1.1;
const NEAR_LANE = 1.6;
/** Largest |cos| between the way of a walker and the lane: more is somebody walking along it. */
const ALONG = 0.72;
/** Roads shared with people: nobody has a claim there, and cars crawl. */
const SHARED = new Set(['service', 'living_street', 'pedestrian', 'track', 'footway', 'path', 'cycleway', 'steps', 'bridleway', 'corridor']);

const _near = new Int32Array(64);

export class OnRoad {
  /** @param {import('../nav/graph.js').NavGraph} g the street graph */
  constructor(g) {
    this.g = g;
    this._flag = new Uint8Array(0);
    this._turn = 0;
    // 0 not looked at, 1 a road with car lanes, 2 not one
    this._road = new Uint8Array(g.edgeCount);
  }

  /** Did the last look find walker `i` on a carriageway? */
  on(i) {
    return this._flag[i] === 1;
  }

  /**
   * Look at the next tenth of the crowd.
   * @param {{cap: number, mode: ArrayLike<number>, key1: Int32Array, x: ArrayLike<number>, z: ArrayLike<number>,
   *   hx?: ArrayLike<number>, hz?: ArrayLike<number>}} w @param {number} cx @param {number} cz @param {number} r2
   */
  scan(w, cx, cz, r2) {
    const cap = Math.min(w.cap, w.key1.length);
    if (this._flag.length < cap) this._flag = new Uint8Array(cap);
    if (!w.hx || !w.hz) return;
    for (let i = this._turn; i < cap; i += TURNS) {
      let on = 0;
      if (w.mode[i] !== 0 && w.key1[i] < 0) {
        const dx = w.x[i] - cx;
        const dz = w.z[i] - cz;
        if (dx * dx + dz * dz < r2 && this._crosses(w.x[i], w.z[i], w.hx[i], w.hz[i])) on = 1;
      }
      this._flag[i] = on;
    }
    this._turn = (this._turn + 1) % TURNS;
  }

  _isRoad(e) {
    let r = this._road[e];
    if (r === 0) {
      const g = this.g;
      r = this._road[e] = !SHARED.has(g.className(e)) && (g.carLanes(2 * e) > 0 || g.carLanes(2 * e + 1) > 0) ? 1 : 2;
    }
    return r === 1;
  }

  /** Is (x, z), walking the way (hx, hz), across a car lane of a street, or a step short of one? */
  _crosses(x, z, hx, hz) {
    const g = this.g;
    const vx = g.vx;
    const vz = g.vz;
    const n = g.edgesInRadius(x, z, 9, _near, 1);
    for (let k = 0; k < n; k++) {
      const e = _near[k];
      if (!this._isRoad(e)) continue;
      for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
        const ax = vx[v];
        const az = vz[v];
        const dx = vx[v + 1] - ax;
        const dz = vz[v + 1] - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const ux = dx / len;
        const uz = dz / len;
        const at = (x - ax) * ux + (z - az) * uz;
        if (at < 0 || at > len) continue;
        const along = hx * ux + hz * uz;
        if (along > ALONG || along < -ALONG) continue;
        // metres right of a -> b, and which way they walk across
        const lat = (z - az) * ux - (x - ax) * uz;
        const way = hz * ux - hx * uz;
        for (let dir = 0; dir < 2; dir++) {
          const de = 2 * e + dir;
          for (let l = 0, L = g.carLanes(de); l < L; l++) {
            const off = lat - (dir === 0 ? 1 : -1) * g.laneOffset(de, l);
            if (off < IN_LANE && off > -IN_LANE) return true;
            if (off < NEAR_LANE && off > -NEAR_LANE && off * way < 0) return true;
          }
        }
      }
    }
    return false;
  }
}
