/**
 * `ctx.world.collision`: keeps a vertical cylinder (the player, later vehicles) out of walls.
 *
 * Obstacles are the walls of the buildings as they are drawn (buildings without `hp` and all parts, each with
 * its own bottom and top), plus bridge parapets. A wall only blocks a body it overlaps vertically, so
 * - a carved passage is open: the part above it starts over the walker's head;
 * - whoever stands on a roof is stopped by the taller neighbour, not by the walls under their feet;
 * - in flight the same call keeps the camera out of the houses (the roofs themselves are ground:
 *   `ctx.world.ground.heightAt`).
 * Walls are one-sided: a body that somehow got inside a building (a teleport, a tile that loaded around it)
 * walks out freely.
 *
 * ```js
 * ctx.world.collision.resolve(from, to, radius, height, out);   // out = where the body may end
 * ```
 */
import { pushOutOfSegments } from './geom/grid.js';

/** Walls whose top is at most this far above the feet are stepped over (the ground handles them). */
export const STEP_HEIGHT = 0.55;
/**
 * Most sub-steps of one move. A step is 0.8 radius, so a 0.3 m body is resolved up to about 15 m per call:
 * 150 m/s at 10 frames a second, 900 m/s at 60. Faster moves are not checked (see `resolve`).
 */
const MAX_STEPS = 64;

const _p = { x: 0, z: 0 };

export class Collision {
  /** @param {import('./query.js').QueryStore} store */
  constructor(store) {
    this.store = store;
  }

  /**
   * Move a vertical cylinder from `from` towards `to` and stop it at walls (it slides along them).
   * @param {{x: number, y: number, z: number}} from start, feet at `.y`
   * @param {{x: number, y: number, z: number}} to wanted end; its `.y` is taken as the height of the feet
   * @param {number} radius @param {number} height
   * @param {{x: number, y: number, z: number}} out receives the end position (y = `to.y`)
   * @returns {typeof out}
   */
  resolve(from, to, radius, height, out) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    const feet = to.y;
    const head = feet + height;
    let n = Math.max(1, Math.ceil(dist / (radius * 0.8)));
    if (n > MAX_STEPS) {
      // Faster than walls can be resolved reliably (fast flight): do not pretend.
      out.x = to.x;
      out.y = to.y;
      out.z = to.z;
      return out;
    }
    _p.x = from.x;
    _p.z = from.z;
    for (let s = 0; s < n; s++) {
      _p.x += dx / n;
      _p.z += dz / n;
      for (let iter = 0; iter < 3; iter++) {
        if (!this._push(_p, radius, feet, head)) break;
      }
    }
    out.x = _p.x;
    out.y = to.y;
    out.z = _p.z;
    return out;
  }

  /**
   * Push a circle out of the walls around it, once.
   * @param {{x: number, z: number}} p world position, modified in place
   * @param {number} radius @param {number} feet @param {number} head
   * @returns {boolean} true when it was moved
   */
  _push(p, radius, feet, head) {
    const sets = this.store.solidsAt(p.x, p.z);
    if (!sets) return false;
    let moved = false;
    for (let k = 0; k < sets.length; k++) {
      const s = sets[k];
      if (!s.segGrid) continue;
      p.x -= s.ox;
      p.z -= s.oz;
      if (pushOutOfSegments(s.segGrid, s.segs, p, radius, feet, head, STEP_HEIGHT)) moved = true;
      p.x += s.ox;
      p.z += s.oz;
    }
    return moved;
  }

  /**
   * True when a circle at a world position touches a wall (for spawn checks and simple agents).
   * @param {number} x @param {number} z @param {number} radius @param {number} feet @param {number} height
   */
  blocked(x, z, radius, feet, height) {
    _p.x = x;
    _p.z = z;
    return this._push(_p, radius, feet, feet + height);
  }
}
