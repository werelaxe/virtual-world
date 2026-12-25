/**
 * Routes on foot as lines on the ground: `planRoute` asks `nav.walk` for the way (pavements, crossings, squares) and
 * writes it as one polyline from the feet of the player to the goal; `RouteLine` keeps where on it the player is.
 * No three.js and no DOM here (tests/guide.test.js runs it on the baked graph).
 */

/** Rings around a point where another pavement is looked for when the nearest one is an island (a closed yard), metres. */
const RINGS = [12, 25, 45, 80, 130];
/** How far from the player or the goal a pavement may be. */
const REACH = 160;
/** A bend sharper than this is kept as a vertex of the line, metres off the straight. */
const STRAIGHT = 0.06;

/**
 * Pavements near a point, nearest first: the nearest one, then others around it (each on another component of the
 * graph, because only that makes a difference to the router).
 * @returns {Array<{wd: number, s: number, dist: number}>}
 */
function pavements(nav, x, z) {
  const walk = nav.walk;
  const g = walk.graph;
  const comp = g.walkComp;
  const hit = nav.createWalkHit();
  const out = [];
  const seen = new Set();
  const take = (px, pz, reach) => {
    const wd = walk.nearest(px, pz, reach, hit);
    if (wd < 0) return;
    const c = comp ? comp[g.edgeA[Math.floor((wd >> 1) / 3)]] : wd >> 1;
    if (seen.has(c)) return;
    seen.add(c);
    // on that lane, the spot nearest to the point itself
    out.push({ wd, s: hit.s, dist: Math.hypot(px - x, pz - z) + hit.dist });
  };
  take(x, z, REACH);
  for (const r of RINGS) for (let k = 0; k < 8; k++) take(x + Math.sin((k * Math.PI) / 4) * r, z + Math.cos((k * Math.PI) / 4) * r, r);
  return out.sort((a, b) => a.dist - b.dist);
}

/** Adds points to `out` (x, z pairs) without repeats and without vertices on a straight. */
function push(out, x, z) {
  const n = out.length;
  if (n >= 2 && Math.hypot(out[n - 2] - x, out[n - 1] - z) < 0.05) return;
  if (n >= 4) {
    const ax = out[n - 4];
    const az = out[n - 3];
    const dx = x - ax;
    const dz = z - az;
    const l = Math.hypot(dx, dz);
    const mx = out[n - 2] - ax;
    const mz = out[n - 1] - az;
    if (l > 0 && Math.abs(mx * dz - mz * dx) / l < STRAIGHT && mx * dx + mz * dz > 0 && mx * dx + mz * dz < l * l) {
      out[n - 2] = x;
      out[n - 1] = z;
      return;
    }
  }
  out.push(x, z);
}

/** How far over an open square the way is drawn straight, and how far past its rim the lanes round it may lie, metres. */
const OPEN = 250;
const RIM = 22;

/**
 * Who stands on an open square walks straight over it, not back to the nearest lane first: the start of the line, up to
 * the last point of the lanes round the square that is seen over it, becomes one straight piece.
 * @param {number[]} pts x, z pairs @param {number} over index of the point where the way first lands after a straight piece
 *   over a square, 0: none (from the middle one gets there as straight as from the rim) @returns {number[]}
 */
function overSquare(walk, sq, pts, over) {
  const ax = pts[0];
  const az = pts[1];
  let last = over && over < pts.length && lengthOf(pts.slice(0, over)) < 100 ? over : 0;
  for (let k = 2, gone = 0; k < pts.length && gone < OPEN; k += 2) {
    gone += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]);
    const l = Math.hypot(pts[k] - ax, pts[k + 1] - az);
    let d = l; // how far one gets on the square itself
    for (let t = 2; t < l; t += 2) {
      if (walk.inSquare(sq, ax + ((pts[k] - ax) * t) / l, az + ((pts[k + 1] - az) * t) / l)) continue;
      d = t;
      break;
    }
    if (l - d < RIM && k > last) last = k;
  }
  return last > 2 ? [ax, az, ...pts.slice(last)] : pts;
}

/** One leg: from a point to a point. @returns {boolean} */
function leg(nav, ax, az, bx, bz, out, opts) {
  const walk = nav.walk;
  const from = pavements(nav, ax, az);
  const to = pavements(nav, bx, bz);
  const sq = walk.squareAt(ax, az);
  if (sq >= 0 && walk.inSquare(sq, bx, bz)) {
    push(out, ax, az); // over the square, straight
    push(out, bx, bz);
    return true;
  }
  // the pair of pavements with a way between them that lies nearest to both points
  let best = null;
  for (const a of from) {
    for (const b of to) {
      const d = a.dist + b.dist;
      if ((!best || d < best.d) && walk.connected(a.wd, b.wd)) best = { a, b, d };
    }
  }
  if (!best) return false;
  const { a, b } = best;
  const p = nav.createSample();
  push(out, ax, az);
  // short enough to need no pavement at all
  if (Math.hypot(ax - bx, az - bz) < 6) {
    push(out, bx, bz);
    return true;
  }
  const line = (wd, s0, s1) => {
    const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 2));
    for (let k = 0; k <= n; k++) {
      walk.sample(wd, s0 + ((s1 - s0) * k) / n, 0, p, 0);
      push(out, p.x, p.z);
    }
  };
  if (a.wd >> 1 === b.wd >> 1) {
    line(a.wd, a.s, b.s);
  } else {
    const path = nav.createPath();
    // The router reckons from the start of the lane; it does not know where on it the player stands. Both ways round
    // are tried when the lane is long, and the shorter line wins.
    let win = null;
    const len = walk.length(a.wd);
    for (const dir of len > 25 ? [0, 1] : [2]) {
      if (!walk.route(dir === 1 ? a.wd ^ 1 : a.wd, b.wd, path, dir === 2 ? opts : { ...opts, turn: false })) continue;
      const pts = [];
      const step = nav.createWalkStep();
      const real = out;
      out = pts;
      push(out, ax, az);
      let over = 0;
      let s = path.des[0] === a.wd ? a.s : len - a.s;
      for (let k = 0; k < path.count; k++) {
        const wd = path.des[k];
        if (k === path.count - 1) {
          const end = wd === b.wd ? b.s : walk.length(wd) - b.s;
          line(wd, Math.min(s, walk.length(wd)), end);
          break;
        }
        const next = path.des[k + 1];
        if (path.via[k + 1]) {
          line(wd, s, walk.length(wd));
          if (!over) over = pts.length;
          s = 0; // straight over the square
        } else {
          walk.step(wd, next, step);
          if (step.sEnd > s) line(wd, s, step.sEnd);
          push(out, step.x0, step.z0);
          push(out, step.x1, step.z1);
          s = step.sStart;
        }
      }
      out = real;
      const l = lengthOf(pts);
      if (!win || l < win.l) win = { l, pts, over };
    }
    if (!win) return false;
    if (sq >= 0) win.pts = overSquare(walk, sq, win.pts, win.over);
    for (let k = 0; k < win.pts.length; k += 2) push(out, win.pts[k], win.pts[k + 1]);
  }
  // the last steps, from the pavement to the door; a point deep inside a block ends at its pavement
  if (b.dist < 15) push(out, bx, bz);
  return true;
}

/** Length of a line of x, z pairs, metres. */
export function lengthOf(pts) {
  let l = 0;
  for (let k = 2; k < pts.length; k += 2) l += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]);
  return l;
}

/** An exit of an underpass belongs to the nearest corner of the pavements within this, metres; the longest underpass. */
const EXIT_REACH = 30;
const LINK_MAX = 110;

/** @type {WeakMap<Object, {key: any, opts: Object}>} per street graph */
const LINKED = new WeakMap();

/**
 * Options of `walk.route` that let the way go through the underpasses, which the graph does not know: to the router an
 * underpass is a small square, crossed straight from one gate to another.
 * @param {Object} walk @param {ReadonlyArray<number[][]>} links the exits `[x, z]` of each underpass
 */
function routeOptions(walk, links) {
  const g = walk.graph;
  const known = LINKED.get(g);
  if (known && known.key === links) return known.opts;
  const squares = walk.squares.slice();
  const gateSquares = new Map([...walk.gateSquares].map(([n, list]) => [n, list.slice()]));
  const exits = links.flatMap((list, l) => list.map(([x, z]) => ({ x, z, l, node: -1, d: EXIT_REACH })));
  for (let n = 0; n < g.nodeX.length && exits.length; n++) {
    let foot = -1;
    for (const e of exits) {
      const dx = g.nodeX[n] - e.x;
      const dz = g.nodeZ[n] - e.z;
      if (dx > e.d || dx < -e.d || dz > e.d || dz < -e.d) continue;
      const d = Math.hypot(dx, dz);
      if (d >= e.d) continue;
      if (foot < 0) {
        foot = 0;
        for (let p = g.nodeAdj0[n]; p < g.nodeAdj0[n + 1] && !foot; p++) for (let side = 0; side < 3; side++) if (walk.walkable(g.adj[p] >> 1, side)) foot = 1;
      }
      if (!foot) break;
      e.node = n;
      e.d = d;
    }
  }
  for (let l = 0; l < links.length; l++) {
    const own = exits.filter((e) => e.l === l && e.node >= 0);
    const gates = Int32Array.from(new Set(own.map((e) => e.node)));
    if (gates.length < 2 || own.some((p) => own.some((q) => Math.hypot(p.x - q.x, p.z - q.z) > LINK_MAX))) continue;
    for (const n of gates) gateSquares.set(n, [...(gateSquares.get(n) || []), squares.length]);
    squares.push({ gates });
  }
  const opts = { squares, gateSquares };
  LINKED.set(g, { key: links, opts });
  return opts;
}

/**
 * The way on foot from a point to a goal, past the points of `via` in their order.
 * @param {Object} nav `ctx.world.nav`
 * @param {{x: number, z: number}} from @param {{x: number, z: number}} to @param {Array<{x: number, z: number}>} [via]
 * @param {ReadonlyArray<number[][]>} [links] underpasses: the exits `[x, z]` of each
 * @returns {{points: Float32Array, length: number, stops: number[]}|null} `stops`: metres along the line to each `via`
 */
export function planRoute(nav, from, to, via = [], links = []) {
  if (!nav || nav.empty || !nav.walk) return null;
  const opts = routeOptions(nav.walk, links);
  const out = [];
  const stops = [];
  let at = from;
  for (const next of [...via, to]) {
    if (!Number.isFinite(next.x) || !Number.isFinite(next.z)) return null;
    if (!leg(nav, at.x, at.z, next.x, next.z, out, opts)) return null;
    if (next !== to) stops.push(lengthOf(out));
    at = next;
  }
  if (out.length === 2) out.push(out[0], out[1] + 0.1);
  return { points: Float32Array.from(out), length: lengthOf(out), stops };
}

/** A line and the place of the player on it. */
export class RouteLine {
  /** @param {Float32Array} points x, z pairs */
  constructor(points) {
    this.points = points;
    const n = points.length / 2;
    /** Metres along the line to each vertex. */
    this.at = new Float32Array(n);
    for (let k = 1; k < n; k++) this.at[k] = this.at[k - 1] + Math.hypot(points[2 * k] - points[2 * k - 2], points[2 * k + 1] - points[2 * k - 1]);
    this.length = this.at[n - 1];
    /** Where the player is: metres along the line and metres away from it (set by `track`). */
    this.along = 0;
    this.off = 0;
    this._seg = 0;
  }

  /**
   * Bring `along` and `off` up to date. The nearest piece ahead within a short walk is preferred, so that a line
   * that passes the same corner twice does not jump; when the player has left that stretch, the whole line is searched.
   * @param {number} x @param {number} z
   */
  track(x, z) {
    this._find(x, z, this.along - 15, this.along + 60);
    if (this.off > 12) {
      const along = this.along;
      const off = this.off;
      this._find(x, z, 0, this.length);
      if (this.off > off - 6) {
        // hardly nearer elsewhere: no jump
        this.along = along;
        this.off = off;
      }
    }
  }

  _find(x, z, from, to) {
    const { points: p, at } = this;
    let best = Infinity;
    let along = this.along;
    for (let k = 0; k + 1 < at.length; k++) {
      if (at[k + 1] < from) continue;
      if (at[k] > to) break;
      const dx = p[2 * k + 2] - p[2 * k];
      const dz = p[2 * k + 3] - p[2 * k + 1];
      const l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - p[2 * k]) * dx + (z - p[2 * k + 1]) * dz) / l2)) : 0;
      const d = Math.hypot(x - p[2 * k] - dx * t, z - p[2 * k + 1] - dz * t);
      if (d < best) {
        best = d;
        along = at[k] + (at[k + 1] - at[k]) * t;
      }
    }
    this.off = best;
    this.along = along;
  }

  /**
   * Point of the line and its direction at `s` metres; the direction is rounded over the vertices, so that the ribbon
   * turns without a break. @param {{x: number, z: number, hx: number, hz: number}} out
   */
  sample(s, out) {
    const { points: p, at } = this;
    const n = at.length;
    s = Math.max(0, Math.min(this.length, s));
    let k = this._seg;
    if (k > n - 2 || at[k] > s) k = 0;
    while (k < n - 2 && at[k + 1] < s) k++;
    this._seg = k;
    const l = at[k + 1] - at[k];
    const t = l > 0 ? (s - at[k]) / l : 0;
    out.x = p[2 * k] + (p[2 * k + 2] - p[2 * k]) * t;
    out.z = p[2 * k + 1] + (p[2 * k + 3] - p[2 * k + 1]) * t;
    let hx = l > 0 ? (p[2 * k + 2] - p[2 * k]) / l : 1;
    let hz = l > 0 ? (p[2 * k + 3] - p[2 * k + 1]) / l : 0;
    const side = t < 0.5 ? k - 1 : k + 1;
    const near = Math.min(t, 1 - t) * l;
    if (side >= 0 && side < n - 1 && near < 0.6 && at[side + 1] > at[side]) {
      const m = at[side + 1] - at[side];
      const w = 0.5 * (1 - near / 0.6);
      hx += ((p[2 * side + 2] - p[2 * side]) / m - hx) * w;
      hz += ((p[2 * side + 3] - p[2 * side + 1]) / m - hz) * w;
      const q = Math.hypot(hx, hz);
      if (q > 0.05) {
        hx /= q;
        hz /= q;
      }
    }
    out.hx = hx;
    out.hz = hz;
    return out;
  }
}
