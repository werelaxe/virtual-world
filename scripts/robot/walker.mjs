/**
 * The robot: a real body (src/player/motion.js) driven over the walk graph and at random, and what it notices.
 *
 * Kinds of trouble
 * - `trap`: the body cannot get away from a place at all (closed in within a few metres);
 * - `blocked`: something stands across a way the walk graph calls open, with no way round it within REACH metres;
 * - `door`: the way ends inside a house, at a door that does not open: no fault;
 * - `snag`: the body stopped at something it could have walked round;
 * - `water`, `below`: it ended in the water, or under the ground; `fall`: it fell more than FALL metres;
 * - `dip`: into the water from the landing of a descent, which is open to it as in life: no fault;
 * - `lift`: its feet jumped more than JUMP metres in one step;
 * - `inside`: it stands inside the walls of a building.
 */
import { PerspectiveCamera } from 'three';
import { Motion, emptyIntent, DEFAULT_PARAMS, STEP_UP } from '../../src/player/motion.js';
import { Player } from '../../src/core/player.js';
import { Rng, seedFrom } from '../../src/core/rng.js';
import { createWalkStep, wdEdge, wdSide, walkLane } from '../../src/sim/nav/walk.js';
import { EDGE } from '../../src/sim/nav/const.js';

export const DT = 1 / 30;
/** Stuck: less than this many metres of progress in STUCK_S seconds of pushing. */
const STUCK_M = 0.5;
const STUCK_S = 3;
const JUMP = 0.6;
const FALL = 1.5;
/** Metres round a stop that are searched for a way round it. */
const REACH = 9;
const CELL = 0.3;
/** Metres between the points of a path. */
const GAP = 0.5;

const _a = { x: 0, y: 0, z: 0 };
const _b = { x: 0, y: 0, z: 0 };
const _c = { x: 0, y: 0, z: 0 };

/** Walls crossed at a height on the way out along an axis (0 = x, 1 = z), those met from inside less the others. */
function winding(g, segs, px, pz, y, axis, sign) {
  const r = Math.floor(axis ? (px - g.minX) / g.cell : (pz - g.minZ) / g.cell);
  if (r < 0 || r >= (axis ? g.cols : g.rows)) return 0;
  const p = axis ? pz : px;
  const q = axis ? px : pz;
  const min = axis ? g.minZ : g.minX;
  const cells = axis ? g.rows : g.cols;
  let sum = 0;
  for (let c = 0; c < cells; c++) {
    const ci = axis ? c * g.cols + r : r * g.cols + c;
    for (let k = g.start[ci]; k < g.start[ci + 1]; k++) {
      const o = g.items[k] * 6;
      if (segs[o + 4] > y || segs[o + 5] < y) continue;
      const qa = segs[o + (axis ? 0 : 1)];
      const qb = segs[o + (axis ? 2 : 3)];
      if (qa > q === qb > q) continue;
      const pa = segs[o + axis];
      const at = pa + ((segs[o + 2 + axis] - pa) * (q - qa)) / (qb - qa);
      // a wall lies in several cells: counted in the one its crossing lies in
      if (Math.min(cells - 1, Math.floor((at - min) / g.cell)) !== c || at > p !== sign > 0) continue;
      sum += (qb > qa ? 1 : -1) * sign * (axis ? -1 : 1);
    }
  }
  return sum;
}

export class Robot {
  /**
   * @param {import('./world.mjs').RobotWorld} world
   * @param {Object} nav `createNav(...)`
   * @param {{seed?: string, walkShare?: number}} [o] `walkShare` of the chains goes at walking speed, the others run
   */
  constructor(world, nav, o = {}) {
    this.world = world;
    this.nav = nav;
    this.seed = o.seed || 'robot';
    this.walkShare = o.walkShare ?? 0.15;
    const ctxWorld = { ground: world.ground, collision: world.collision, tiles: null, nav: null };
    const city = { waterLevel: world.waterLevel, curbHeight: world.curb, tileSize: world.T, hasTile: () => false };
    this.player = new Player({ camera: new PerspectiveCamera(70, 1, 0.2, 100), events: { emit() {}, on() {} }, city, world: ctxWorld });
    this.motion = new Motion({ player: this.player, world: ctxWorld, city });
    this.intent = emptyIntent();
    this.found = [];
    this.stats = { metres: 0, seconds: 0, steps: 0, lanes: 0, lanesClear: 0, wanders: 0 };
    this._sample = nav.createSample();
    this._step = createWalkStep();
    this._opt = new Int32Array(64);
    this._tile = '';
    this._over = 0;
  }

  /** Tiles round a point in memory. */
  _ensure(x, z) {
    const T = this.world.T;
    const i = Math.floor(x / T);
    const j = Math.floor(-z / T);
    const key = `${i}_${j}`;
    if (key === this._tile) return;
    this._tile = key;
    this.world.load(i - 1, j - 1, i + 1, j + 1);
  }

  /** Put the body somewhere, on the surface nearest below `y` (default: near the ground). */
  place(x, z, y) {
    this._ensure(x, z);
    const p = this.player;
    p.position.set(x, this.world.ground.heightAt(x, z, y === undefined ? 1.2 : y + STEP_UP), z);
    p.velocity.set(0, 0, 0);
    p.grounded = true;
    this.motion.reset(false);
    this.motion._setSwimming(false);
    this.motion.inWater = false;
    this._air = p.position.y;
    this._insideAt = 0;
    this._was = false;
  }

  /** Height at which a body can stand at a point, about `y` or on a terrace over it; null: not at all. */
  free(x, z, y) {
    const w = this.world;
    for (const h of [w.ground.heightAt(x, z, y + STEP_UP), w.ground.heightAt(x, z, y + 1.8)]) {
      if (h < -1 && !w.ground.inWell) continue;
      if (this.motion.ledgeAt(x, z, h) || w.collision.blocked(x, z, this.player.radius, h, this.player.height)) continue;
      if (this.insideOf(x, z, h + 0.6, true)) continue;
      return h;
    }
    return null;
  }

  note(kind, extra) {
    const p = this.player.position;
    this.found.push({ kind, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), ...extra });
  }

  /** One step towards a point; watches the body. @returns {'ok'|'water'|'below'|'inside'} */
  drive(tx, tz, run, what) {
    const p = this.player;
    const pos = p.position;
    p.yaw = Math.atan2(tx - pos.x, -(tz - pos.z));
    this.intent.moveY = 1;
    this.intent.run = run;
    const x0 = pos.x;
    const y0 = pos.y;
    const z0 = pos.z;
    const wasGrounded = p.grounded;
    this.motion.walk(DT, this.intent, DEFAULT_PARAMS);
    this._ensure(pos.x, pos.z);
    this.stats.steps++;
    this.stats.seconds += DT;
    const d = Math.hypot(pos.x - x0, pos.z - z0);
    this.stats.metres += d;
    if (this.motion.inWater) {
      this.note(this._air < -0.4 ? 'dip' : 'water', { from: [+x0.toFixed(1), +z0.toFixed(1)], ...what });
      return 'water';
    }
    if (wasGrounded && p.grounded && Math.abs(pos.y - y0) > JUMP) this.note('lift', { h: +(pos.y - y0).toFixed(2), ...what });
    if (p.grounded) {
      if (!wasGrounded && this._air - pos.y > FALL) this.note('fall', { h: +(this._air - pos.y).toFixed(2), ...what });
      this._air = pos.y;
      if (pos.y < -0.3) {
        const s = this.world.ground.surfaceAt(pos.x, pos.z, pos.y + 0.1);
        if (!this.world.ground.inWell && (s.type === 'land' || s.type === 'road')) {
          this.note('below', what);
          return 'below';
        }
      }
    }
    if (!Number.isFinite(pos.x + pos.y + pos.z)) {
      this.note('nan', what);
      return 'below';
    }
    this._insideAt += d;
    if (this._insideAt > 2) {
      this._insideAt = 0;
      const set = this.insideOf(pos.x, pos.z, pos.y + 2.2); // over fences and monuments
      if (set) {
        // told once per stay
        if (!this._was) this.note('inside', { set, ...what });
        this._was = true;
        return 'inside';
      }
      this._was = false;
    }
    return 'ok';
  }

  /** The set of building walls (generic or landmark; with `any` also fences and furniture) a point lies inside of, or null. */
  insideOf(x, z, y, any = false) {
    const w = this.world;
    const sets = w.store.solidsAt(x, z);
    if (!sets) return null;
    for (const s of sets) {
      if (s.robotHouse === undefined) {
        s.robotHouse = null;
        for (const [id, q] of w.store._sets) if (q === s) s.robotHouse = id;
      }
      if (!s.segGrid || !(any || /^(b|lm):/.test(s.robotHouse))) continue;
      const g = s.segGrid;
      const lx = x - s.ox;
      const lz = z - s.oz;
      // closed walls give the same number whichever way one looks out; screens, wings and porticoes, open ones, do not
      const n = winding(g, s.segs, lx, lz, y, 0, 1);
      if (n !== 0 && winding(g, s.segs, lx, lz, y, 0, -1) === n && winding(g, s.segs, lx, lz, y, 1, 1) === n && winding(g, s.segs, lx, lz, y, 1, -1) === n) return s.robotHouse;
    }
    return null;
  }

  /**
   * Where can the body get to on foot from where it is, within REACH metres?
   * @param {Array<{x: number, z: number}>} goals
   * @returns {{goal: number, far: number, area: number}} index of the first goal reached (-1), the furthest it gets,
   *   the area it can move in
   */
  flood(goals) {
    const pos = this.player.position;
    const n = Math.ceil(REACH / CELL);
    const N = 2 * n + 1;
    const ys = new Float32Array(N * N).fill(NaN);
    const queue = [n * N + n];
    ys[queue[0]] = pos.y;
    let far = 0;
    let goal = -1;
    for (let q = 0; q < queue.length; q++) {
      const at = queue[q];
      const ci = (at % N) - n;
      const cj = Math.floor(at / N) - n;
      const y = ys[at];
      _a.x = pos.x + ci * CELL;
      _a.y = y;
      _a.z = pos.z + cj * CELL;
      const d = Math.hypot(ci, cj) * CELL;
      if (d > far) far = d;
      for (let g = 0; g < goals.length; g++) {
        if ((goal < 0 || g > goal) && Math.hypot(goals[g].x - _a.x, goals[g].z - _a.z) < 0.7) goal = g;
      }
      if (goal === goals.length - 1 && goals.length) break;
      for (let k = 0; k < 8; k++) {
        const di = [1, -1, 0, 0, 1, 1, -1, -1][k];
        const dj = [0, 0, 1, -1, 1, -1, 1, -1][k];
        const i2 = ci + di;
        const j2 = cj + dj;
        if (Math.abs(i2) > n || Math.abs(j2) > n) continue;
        const to = (j2 + n) * N + i2 + n;
        if (ys[to] === ys[to]) continue;
        _b.x = pos.x + i2 * CELL;
        _b.z = pos.z + j2 * CELL;
        _b.y = y;
        this.world.collision.resolve(_a, _b, this.player.radius, this.player.height, _c);
        if (Math.hypot(_c.x - _b.x, _c.z - _b.z) > 0.12) continue;
        if (this.motion.ledgeAt(_b.x, _b.z, y)) continue;
        ys[to] = this.world.ground.heightAt(_b.x, _b.z, y + STEP_UP);
        queue.push(to);
      }
    }
    return { goal, far: +far.toFixed(1), area: +(queue.length * CELL * CELL).toFixed(1) };
  }

  /** What the body leans on in the direction it wants to go. */
  cause(tx, tz) {
    const p = this.player.position;
    const d = Math.hypot(tx - p.x, tz - p.z) || 1;
    const walls = this.world.wallsAt(p.x + ((tx - p.x) / d) * 0.25, p.z + ((tz - p.z) / d) * 0.25, 0.45, p.y);
    if (walls.length) {
      const w = walls[0];
      return { set: w.id, seg: w.seg.map((v) => +v.toFixed(2)), top: +(w.seg[5] - p.y).toFixed(2) };
    }
    for (const k of [0.1, 0.3, 0.6]) {
      const x = p.x + ((tx - p.x) / d) * k;
      const z = p.z + ((tz - p.z) / d) * k;
      if (this.motion.ledgeAt(x, z, p.y)) {
        const s = this.world.ground.surfaceAt(x, z, p.y + 3);
        return { set: `ledge:${s.type}`, top: +(s.y - p.y).toFixed(2) };
      }
    }
    return { set: '?' };
  }

  /* ---------------------------------------------------------------------------------------- the walk graph */

  /** Points of a lane from `s0` to `s1`, appended to `out`. */
  _lane(out, wd, s0, s1, lateral) {
    const n = Math.max(1, Math.ceil((s1 - s0) / GAP));
    for (let k = 0; k <= n; k++) {
      const s = s0 + ((s1 - s0) * k) / n;
      // towards the ends the line itself: corners and kerbs are where the graph says
      const f = Math.min(1, Math.min(s - s0, s1 - s) / 3);
      const p = this.nav.walk.sample(wd, s, lateral * f, this._sample);
      out.push({ x: p.x, y: p.y, z: p.z, wd });
    }
  }

  /**
   * Walk every lane of a list, one way, in chains as long as they get.
   * @param {number[]} lanes undirected walk lanes (`wd >> 1`)
   */
  walkLanes(lanes) {
    const walk = this.nav.walk;
    const left = new Set(lanes);
    for (const first of lanes) {
      if (!left.has(first)) continue;
      const rng = new Rng(seedFrom(`${this.seed}:${first}`));
      const run = rng.next() >= this.walkShare;
      let wd = first << 1;
      let s0 = walk.length(wd) - walk.last(wd ^ 1);
      const path = [];
      const chain = [];
      while (true) {
        left.delete(wd >> 1);
        chain.push(wd);
        const lateral = (rng.next() * 2 - 1) * Math.max(0, Math.min(1, walk.halfWidth(wd) - 0.6));
        let next = -1;
        const n = walk.options(wd, this._opt, null, 100);
        for (let k = 0; k < n && next < 0; k++) if (left.has(this._opt[k] >> 1)) next = this._opt[k];
        if (next < 0 || chain.length > 40) {
          const s1 = walk.last(wd);
          if (s1 > s0) this._lane(path, wd, s0, s1, lateral);
          path.on = n > 0;
          break;
        }
        const st = walk.step(wd, next, this._step);
        if (st.sEnd > s0) this._lane(path, wd, s0, st.sEnd, lateral);
        const m = Math.ceil(Math.hypot(st.x1 - st.x0, st.z1 - st.z0) / GAP);
        for (let k = 0; k <= m; k++) path.push({ x: st.x0 + ((st.x1 - st.x0) * k) / (m || 1), y: st.y0 + ((st.y1 - st.y0) * k) / (m || 1), z: st.z0 + ((st.z1 - st.z0) * k) / (m || 1), wd: next, cross: st.cross });
        s0 = st.sStart;
        wd = next;
      }
      if (path.length < 2) continue;
      this.follow(path, run);
      this.stats.lanes += chain.length;
    }
  }

  /** Follow a path to its end; a stop is looked into, noted, and the body set down behind it. */
  follow(path, run) {
    const pos = this.player.position;
    const g = this.nav.streets;
    let at = 0;
    const set = (k) => {
      // a free place on the path from point k on
      for (; k < path.length; k++) {
        const q = path[k];
        this._ensure(q.x, q.z);
        const y = this.free(q.x, q.z, q.y);
        if (y === null) continue;
        this.place(q.x, q.z, y);
        at = k;
        return true;
      }
      return false;
    };
    if (!set(0)) return;
    let best = 0;
    let bestX = pos.x;
    let bestZ = pos.z;
    let since = 0;
    while (at < path.length - 1) {
      while (at < path.length - 1 && Math.hypot(path[at].x - pos.x, path[at].z - pos.z) < 1.3) at++;
      const q = path[at];
      const e = wdEdge(q.wd);
      const what = { edge: e, side: wdSide(q.wd) };
      const r = this.drive(q.x, q.z, run, what);
      if (r === 'water' || r === 'below' || r === 'inside') {
        if (!set(at + 8)) return;
        since = 0;
        best = at;
        continue;
      }
      // progress: a further point of the path, or half a metre nearer to the present one
      if (at > best || Math.hypot(pos.x - bestX, pos.z - bestZ) > STUCK_M) {
        if (at > best) this._over = 0;
        else if (++this._over > 40) since = STUCK_S; // goes to and fro in front of something
        best = at;
        bestX = pos.x;
        bestZ = pos.z;
        if (since < STUCK_S) since = 0;
      }
      since += DT;
      if (since < STUCK_S) continue;
      this._over = 0;
      since = 0;
      const goals = [];
      for (let k = at + 2; k < path.length && goals.length < 12; k++) if (Math.hypot(path[k].x - pos.x, path[k].z - pos.z) < REACH - 0.8) goals.push(path[k]);
      if (!goals.length) goals.push(path[path.length - 1]);
      const f = this.flood(goals);
      let kind = f.goal >= 0 ? 'snag' : f.far < 3.5 ? 'trap' : 'blocked';
      if (kind === 'blocked') {
        // the way leads into a house: to its door and no further, or out again on the other side?
        let k = at;
        while (k < path.length && k < at + 5 && !this.insideOf(path[k].x, path[k].z, pos.y + 1)) k++;
        if (k < path.length && k < at + 5) {
          // (a way that goes on beyond the end of this path is no way to a door either)
          what.through = path.on ? 1 : 0;
          for (; k < path.length && k < at + 200; k++) if (!this.insideOf(path[k].x, path[k].z, pos.y + 1)) what.through = 1;
          if (!what.through) kind = 'door';
        } else if (at >= path.length - 1 && !path.on) kind = 'door';
      }
      this.note(kind, { ...this.cause(q.x, q.z), ...what, flags: g.edgeFlags[e], cross: q.cross || 0, far: f.far, area: f.area });
      if (!set(at + 6)) return;
      best = at;
      bestX = pos.x;
      bestZ = pos.z;
    }
  }

  /* ---------------------------------------------------------------------------------------------- at random */

  /**
   * Walk about at random from a point: straight on for a while, then another way; at a wall another way at once.
   * @param {number} seconds
   */
  wander(x, z, y, seconds, seed) {
    const rng = new Rng(seedFrom(`${this.seed}:w:${seed}`));
    this._ensure(x, z);
    const h = this.free(x, z, y ?? 0.15);
    if (h === null) return;
    this.place(x, z, h);
    const pos = this.player.position;
    this.stats.wanders++;
    let t = 0;
    let turn = 0;
    let yaw = 0;
    let ox = pos.x;
    let oz = pos.z;
    let still = 0;
    const run = rng.next() < 0.7;
    const what = { wander: 1 };
    while (t < seconds) {
      if (t >= turn) {
        yaw = rng.next() * 2 * Math.PI;
        turn = t + 1.5 + rng.next() * 8;
      }
      if (this.world.ground.surfaceAt(pos.x + Math.sin(yaw) * 0.8, pos.z - Math.cos(yaw) * 0.8, pos.y + STEP_UP).water) {
        // the open edge of a bank: not somewhere one walks to by accident
        if (this.world.ground._type === 3) {
          turn = 0;
          t += DT;
          continue;
        }
      }
      const r = this.drive(pos.x + Math.sin(yaw) * 5, pos.z - Math.cos(yaw) * 5, run, what);
      if (r === 'water' || r === 'below' || r === 'inside') return;
      t += DT;
      still += DT;
      if (Math.hypot(pos.x - ox, pos.z - oz) > STUCK_M) {
        ox = pos.x;
        oz = pos.z;
        still = 0;
      } else if (still > STUCK_S) {
        const f = this.flood([]);
        if (f.far < 3) {
          this.note('trap', { ...this.cause(pos.x + Math.sin(yaw), pos.z - Math.cos(yaw)), far: f.far, area: f.area, ...what });
          return;
        }
        still = 0;
        turn = 0;
      } else if (still > 0.6 && turn - t > 0.5) turn = t;
    }
  }
}

/** Is a walk lane one that is meant to be open? */
export function openLane(g, e) {
  return (g.edgeFlags[e] & (EDGE.TUNNEL | EDGE.GATED)) === 0;
}

/**
 * The walk lanes of the city by square of `size` metres (a lane belongs to the square its middle lies in).
 * @returns {Map<string, number[]>} "i_j" -> undirected lanes
 */
export function lanesByBlock(nav, size) {
  const g = nav.streets;
  const out = new Map();
  const p = nav.createSample();
  for (let e = 0; e < g.edgeCount; e++) {
    if (!openLane(g, e)) continue;
    for (let side = 0; side < 3; side++) {
      if (!nav.walk.walkable(e, side)) continue;
      const wd = walkLane(e, side, 0);
      nav.walk.sample(wd, g.edgeLen[e] / 2, 0, p, 0);
      const key = `${Math.floor(p.x / size)}_${Math.floor(-p.z / size)}`;
      const list = out.get(key);
      if (list) list.push(wd >> 1);
      else out.set(key, [wd >> 1]);
    }
  }
  return out;
}

/**
 * One block: all its lanes, then the random walkers (yards, passages, squares).
 * @param {{share?: number, wanders?: number}} o `share` of the lanes (0..1), number of random walkers
 */
export function runBlock(robot, key, lanes, o = {}) {
  const { nav } = robot;
  const g = nav.streets;
  const walk = nav.walk;
  const rng = new Rng(seedFrom(`${robot.seed}:block:${key}`));
  const share = o.share ?? 1;
  const list = share < 1 ? lanes.filter(() => rng.next() < share) : lanes;
  robot.walkLanes(list);
  const p = nav.createSample();
  const yards = lanes.filter((l) => l % 3 === 0 && ((g.edgeFlags[(l / 3) | 0] & (EDGE.PRIVATE | EDGE.PASSAGE)) || g.edgeWidth[(l / 3) | 0] < 5));
  const wanders = Math.round((o.wanders ?? 40) * Math.min(1, lanes.length / 800));
  for (let k = 0; k < wanders; k++) {
    const from = yards.length && k % 4 ? yards : lanes;
    const l = from[Math.floor(rng.next() * from.length)];
    const len = g.edgeLen[(l / 3) | 0];
    walk.sample(l << 1, len * rng.next(), 0, p);
    robot.wander(p.x, p.z, p.y, 60, `${key}:${k}`);
  }
}

/** Squares of the walk graph that begin in a block. */
export function runSquares(robot, n) {
  const walk = robot.nav.walk;
  const q = { x: 0, z: 0 };
  walk.squares.forEach((sq, i) => {
    const rng = new Rng(seedFrom(`${robot.seed}:square:${i}`));
    const c = Math.min(n, 2 + Math.round(sq.area / 1500));
    for (let k = 0; k < c; k++) if (walk.randomPoint(i, () => rng.next(), q)) robot.wander(q.x, q.z, 1, 60, `sq${i}:${k}`);
  });
}
