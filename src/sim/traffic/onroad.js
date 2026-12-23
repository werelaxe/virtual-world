/**
 * Walkers who cross a carriageway where the walk graph has no crossing: a pavement line that runs over the mouth
 * of a side street, a mapped path that comes out on a road. They hold no crossing key, so the rules of the
 * crossings do not know them and cars drove through them. `OnRoad` finds them by where they stand, a tenth of the
 * crowd a step, for the last guard of the cars and the buses (`_gatherWalkers`, `_walkerGap`).
 *
 * People who walk ALONG a lane (a footway mapped inside the carriageway the city data draws) are left out: every
 * car behind them would crawl at their pace. In a yard that is just what a car does, so there they count. Those
 * who stand are left out as well: somebody who waits for the green man at a corner that lies in the turn of a car
 * would hold it, and the street behind it, for as long as he waits.
 *
 * A tram looks at its track the same way (`rails`): the middle of a wide crossing lies on the tram bed, where no
 * carriageway is, and trams went through those who were half across.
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
const NEAR_LANE = 3;
/** The same for the track of a tram, which needs a longer way to stop. */
const IN_TRACK = 1.4;
const NEAR_TRACK = 5;
/** Largest |cos| between the way of a walker and the lane: more is somebody walking along it. */
const ALONG = 0.72;
/** Slowest walk that counts as crossing, m/s. */
const MOVES = 0.25;
/** Roads shared with people (yards): there a car keeps behind whoever walks in its way, whichever way they walk. */
const SHARED = new Set(['service', 'living_street', 'pedestrian', 'track', 'footway', 'path', 'cycleway', 'steps', 'bridleway', 'corridor']);

const _near = new Int32Array(64);

export class OnRoad {
  /**
   * @param {import('../nav/graph.js').NavGraph} g the street graph
   * @param {import('../nav/graph.js').NavGraph|null} [rails] the tram graph, for those who drive on it
   */
  constructor(g, rails = null) {
    this.g = g;
    this.rails = rails && rails.edgeCount > 0 ? rails : null;
    this._flag = new Uint8Array(0);
    this._turn = 0;
    // 0 not looked at, 1 a road with car lanes, 2 not one, 3 a yard or another road shared with people
    this._road = new Uint8Array(g.edgeCount);
  }

  /** Did the last look find walker `i` on a carriageway? */
  on(i) {
    return this._flag[i] === 1;
  }

  /**
   * Look at the next tenth of the crowd.
   * @param {{cap: number, mode: ArrayLike<number>, key1: Int32Array, x: ArrayLike<number>, z: ArrayLike<number>,
   *   hx?: ArrayLike<number>, hz?: ArrayLike<number>, v?: ArrayLike<number>,
   *   cursors?: Array<import('../nav/cursor.js').WalkCursor|null>}} w @param {number} cx @param {number} cz @param {number} r2
   */
  scan(w, cx, cz, r2) {
    const cap = Math.min(w.cap, w.key1.length);
    if (this._flag.length < cap) this._flag = new Uint8Array(cap);
    if (!w.hx || !w.hz) return;
    for (let i = this._turn; i < cap; i += TURNS) {
      let on = 0;
      if (w.mode[i] !== 0 && w.key1[i] < 0 && (!w.v || w.v[i] > MOVES)) {
        const dx = w.x[i] - cx;
        const dz = w.z[i] - cz;
        // (who has a crossing ahead stops at its kerb and is counted there: only where he is matters)
        const cu = w.cursors ? w.cursors[i] : null;
        const near = cu && cu.next >= 0 && cu.step && cu.step.cross !== 0 ? IN_LANE : NEAR_LANE;
        if (dx * dx + dz * dz < r2 && (this._crosses(w.x[i], w.z[i], w.hx[i], w.hz[i], near) || (this.rails && this._crossesRails(w.x[i], w.z[i], w.hx[i], w.hz[i], near)))) on = 1;
      }
      this._flag[i] = on;
    }
    this._turn = (this._turn + 1) % TURNS;
  }

  _kind(e) {
    let r = this._road[e];
    if (r === 0) {
      const g = this.g;
      r = this._road[e] = g.carLanes(2 * e) > 0 || g.carLanes(2 * e + 1) > 0 ? (SHARED.has(g.className(e)) ? 3 : 1) : 2;
    }
    return r;
  }

  /** Is (x, z), walking the way (hx, hz), across a track, or about to step on it? (`near`: as for the lanes) */
  _crossesRails(x, z, hx, hz, near) {
    const g = this.rails;
    const vx = g.vx;
    const vz = g.vz;
    const reach = near > IN_LANE ? NEAR_TRACK : IN_TRACK;
    const n = g.edgesInRadius(x, z, reach, _near, 0);
    for (let k = 0; k < n; k++) {
      const e = _near[k];
      for (let v = g.edgeV0[e], v1 = g.edgeV0[e + 1] - 1; v < v1; v++) {
        const dx = vx[v + 1] - vx[v];
        const dz = vz[v + 1] - vz[v];
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const at = ((x - vx[v]) * dx + (z - vz[v]) * dz) / len;
        if (at < 0 || at > len) continue;
        const along = (hx * dx + hz * dz) / len;
        if (along > ALONG || along < -ALONG) continue;
        const lat = ((z - vz[v]) * dx - (x - vx[v]) * dz) / len;
        if (lat < IN_TRACK && lat > -IN_TRACK) return true;
        if (lat < reach && lat > -reach && lat * (hz * dx - hx * dz) < 0) return true;
      }
    }
    return false;
  }

  /**
   * Is (x, z), walking the way (hx, hz), across a car lane of a street, or less than `near` metres short of it, or
   * anywhere in the lane of a yard?
   */
  _crosses(x, z, hx, hz, near) {
    const g = this.g;
    const vx = g.vx;
    const vz = g.vz;
    const n = g.edgesInRadius(x, z, 9, _near, 1);
    for (let k = 0; k < n; k++) {
      const e = _near[k];
      const kind = this._kind(e);
      if (kind === 2) continue;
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
        if (kind === 1 && (along > ALONG || along < -ALONG)) continue;
        // metres right of a -> b, and which way they walk across
        const lat = (z - az) * ux - (x - ax) * uz;
        const way = hz * ux - hx * uz;
        for (let dir = 0; dir < 2; dir++) {
          const de = 2 * e + dir;
          for (let l = 0, L = g.carLanes(de); l < L; l++) {
            const off = lat - (dir === 0 ? 1 : -1) * g.laneOffset(de, l);
            if (off < IN_LANE && off > -IN_LANE) return true;
            if (kind === 1 && off < near && off > -near && off * way < 0) return true;
          }
        }
      }
    }
    return false;
  }
}
