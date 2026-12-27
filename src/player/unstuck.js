/**
 * Two quiet helps for a body on foot that stands still although the player pushes (no DOM, no scene; tested in
 * tests/robot.test.js and by the robot walker, scripts/robot.mjs):
 *
 * - {@link sidestep}: a post, a bin, the corner of a stall straight ahead. A person walks round it without a thought;
 *   the body steps aside by up to ASIDE metres when the way is free behind that.
 * - {@link Rescue}: a place one cannot leave at all, neither walking nor jumping (a gap between a wall and a fence, a
 *   tile that appeared round the body). After RESCUE_S seconds of pushing the body is set back to the last free place
 *   it came along.
 */
import { Vector3 } from 'three';

/** Furthest step to the side round an obstacle, metres. */
export const ASIDE = 0.9;
/** Free way wanted behind the obstacle's edge, metres. */
const BEYOND = 0.45;
/** Seconds of standing still before the step to the side begins. */
const ASIDE_AFTER = 0.12;

/** Seconds of pushing without moving before a rescue. */
export const RESCUE_S = 5;
/** Metres that count as moving. */
const MOVED = 0.6;
/** A place is one that cannot be left when the body gets no further than this from it, metres. */
const PEN = 4;
const CELL = 0.3;
/** Highest obstacle a jump carries over: a jump and a step at its top, metres. */
const HOP = 1.1;
/** Metres between the remembered places, and their number. */
const TRAIL_GAP = 4;
const TRAIL_N = 12;

// vectors, not plain points: the collision contract may copy into them
const _from = new Vector3();
const _to = new Vector3();
const _out = new Vector3();

/** Can the body go straight from a to b, both at the height of the feet? */
function clear(motion, ax, az, bx, bz, feet) {
  _from.x = ax;
  _to.x = bx;
  _from.z = az;
  _to.z = bz;
  _from.y = feet;
  motion._resolveWalls(_from, _to, feet, _out);
  return Math.hypot(_out.x - bx, _out.z - bz) < 0.03 && !motion.ledgeAt(bx, bz, feet);
}

/**
 * Called after the horizontal move of a step on foot.
 * @param {import('./motion.js').Motion} m
 * @param {number} dt
 * @param {number} fx @param {number} fz position before the move
 * @param {number} wx @param {number} wz the wished velocity, m/s
 */
export function sidestep(m, dt, fx, fz, wx, wz) {
  const pos = m.player.position;
  const speed = Math.hypot(wx, wz);
  if (speed < 0.3 || dt <= 0) {
    m.stalled = 0;
    m.side = 0;
    return;
  }
  const ux = wx / speed;
  const uz = wz / speed;
  const along = ((pos.x - fx) * ux + (pos.z - fz) * uz) / dt;
  if (along > 0.25 * speed || Math.hypot(pos.x - fx, pos.z - fz) > 0.5 * speed * dt) {
    m.stalled = Math.max(0, m.stalled - 2 * dt);
    if (m.stalled === 0) m.side = 0;
    return;
  }
  m.stalled += dt;
  if (m.stalled < ASIDE_AFTER) return;
  const step = Math.min(0.12, 0.6 * speed * dt);
  // the nearer free side; the one begun stays, so that the body does not dither
  let side = 0;
  for (let d = 0.15; d <= ASIDE + 1e-6 && !side; d += 0.15) {
    for (let k = 0; k < 2 && !side; k++) {
      const s = (m.side || 1) * (k ? -1 : 1);
      if (k && m.side) break;
      const x = pos.x - uz * s * d;
      const z = pos.z + ux * s * d;
      if (clear(m, pos.x, pos.z, x, z, pos.y) && clear(m, x, z, x + ux * BEYOND, z + uz * BEYOND, pos.y)) side = s;
    }
  }
  m.side = side;
  if (!side) {
    // nothing there: ask again a little later
    m.stalled = -0.2;
    return;
  }
  const x = pos.x - uz * side * step;
  const z = pos.z + ux * side * step;
  if (!clear(m, pos.x, pos.z, x, z, pos.y)) return;
  pos.x = x;
  pos.z = z;
}

/**
 * How far the body can get from a place, looking no further than `reach` metres.
 * @param {import('./motion.js').Motion} motion
 * @param {number} hop height of the obstacles it gets over besides its step, metres
 * @returns {number} metres
 */
export function reachFrom(motion, x, y, z, reach = PEN, hop = HOP) {
  const n = Math.ceil(reach / CELL);
  const N = 2 * n + 1;
  const ys = new Float32Array(N * N).fill(NaN);
  const queue = [n * N + n];
  ys[queue[0]] = y;
  const lift = Math.max(0, hop - 0.55);
  let far = 0;
  for (let q = 0; q < queue.length; q++) {
    const ci = (queue[q] % N) - n;
    const cj = Math.floor(queue[q] / N) - n;
    const feet = ys[queue[q]];
    far = Math.max(far, Math.hypot(ci, cj) * CELL);
    if (far >= reach) break;
    for (let k = 0; k < 4; k++) {
      const i = ci + (k === 0 ? 1 : k === 1 ? -1 : 0);
      const j = cj + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (Math.abs(i) > n || Math.abs(j) > n) continue;
      const to = (j + n) * N + i + n;
      if (ys[to] === ys[to]) continue;
      if (!clear(motion, x + ci * CELL, z + cj * CELL, x + i * CELL, z + j * CELL, feet + lift)) continue;
      ys[to] = motion.height(x + i * CELL, z + j * CELL, feet + hop);
      queue.push(to);
    }
  }
  return far;
}

/** Sets a player who cannot leave a place back to the last free one. One per controller. */
export class Rescue {
  constructor() {
    /** Places walked over, x, y, z; the last one written is `head`. */
    this.trail = new Float64Array(TRAIL_N * 3);
    this.reset();
  }

  /** Forget the way (teleport, landing after a flight). */
  reset() {
    this.head = -1;
    this.count = 0;
    this.pushing = 0;
    this.x = NaN;
    this.z = NaN;
  }

  /**
   * One frame on foot.
   * @param {number} dt seconds
   * @param {import('./motion.js').Motion} motion
   * @param {boolean} pushing the player wants to move
   * @returns {boolean} true when the body was set back
   */
  update(dt, motion, pushing) {
    const p = motion.player;
    const pos = p.position;
    if (!(Math.hypot(pos.x - this.x, pos.z - this.z) < MOVED)) {
      this.x = pos.x;
      this.z = pos.z;
      this.pushing = 0;
      this._remember(motion);
      return false;
    }
    if (!pushing || motion.swimming || motion.inWater || motion.climb || motion.snap) return false;
    this.pushing += dt;
    if (this.pushing < RESCUE_S) return false;
    this.pushing = 0;
    if (!motion.groundFinal(pos.x, pos.z)) return false;
    if (p.grounded && reachFrom(motion, pos.x, pos.y, pos.z) >= PEN) return false;
    return this._back(motion);
  }

  _remember(motion) {
    const p = motion.player;
    const pos = p.position;
    if (!p.grounded || motion.inWater || (motion.surfaceType !== 'land' && motion.surfaceType !== 'road' && motion.surfaceType !== 'deck')) return;
    const t = this.trail;
    if (this.head >= 0 && Math.hypot(pos.x - t[this.head * 3], pos.z - t[this.head * 3 + 2]) < TRAIL_GAP) return;
    this.head = (this.head + 1) % TRAIL_N;
    this.count = Math.min(TRAIL_N, this.count + 1);
    t[this.head * 3] = pos.x;
    t[this.head * 3 + 1] = pos.y;
    t[this.head * 3 + 2] = pos.z;
  }

  _fits(motion, x, y, z) {
    const c = motion.collision;
    const p = motion.player;
    if (c && typeof c.blocked === 'function' && c.blocked(x, z, p.radius, y, p.height)) return false;
    return !motion.ledgeAt(x, z, y) && !motion.insideBuilding(x, z) && reachFrom(motion, x, y, z) >= PEN;
  }

  _back(motion) {
    const pos = motion.player.position;
    const t = this.trail;
    for (let k = 0; k < this.count; k++) {
      const o = ((this.head - k + TRAIL_N) % TRAIL_N) * 3;
      if (this._fits(motion, t[o], t[o + 1], t[o + 2])) return this._set(motion, t[o], t[o + 1], t[o + 2]);
    }
    // began in the pen (a teleport): the nearest free place
    for (let r = 1; r <= 40; r += r < 10 ? 1 : 3) {
      const n = Math.max(8, Math.round(2 * r));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * Math.PI;
        const x = pos.x + Math.sin(a) * r;
        const z = pos.z - Math.cos(a) * r;
        const s = motion.surface(x, z, pos.y + 2.5);
        if (s && (s.water || s.type === 'roof')) continue;
        const y = motion.height(x, z, pos.y + 2.5);
        if (this._fits(motion, x, y, z)) return this._set(motion, x, y, z);
      }
    }
    return false;
  }

  _set(motion, x, y, z) {
    const p = motion.player;
    p.position.set(x, y, z);
    p.velocity.set(0, 0, 0);
    motion.reset(false);
    this.x = x;
    this.z = z;
    return true;
  }
}
