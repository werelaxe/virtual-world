/**
 * Is a car hidden from the camera behind a house? Rays against the wall segments the collision system keeps
 * (`ctx.world.collision.store`, src/world/query.js: buildings, landmarks, bridge and embankment walls ...),
 * walking the tiles and the segment grids each ray crosses. Pure: no three.js, so the tests can fill a store by
 * hand.
 *
 * Only tall walls hide (top minus foot at least `MIN_WALL` metres: railings, parapets, fences and kerbs do not),
 * and only where the ray passes between the wall's foot and its top (a carved passage or an arcade leaves the
 * ray open under it; from the air a ray passes over the lower roofs). Walls are two-sided here.
 *
 * ```js
 * const occ = new Occlusion(() => ctx.world.collision && ctx.world.collision.store);
 * occ.blocked(ax, ay, az, bx, by, bz);              // a wall between the two points?
 * occ.bodyHidden(cam, x, y, z, hx, hz, L);          // front, middle and rear of a car body all behind walls?
 * ```
 * Without a store (no tiles yet) nothing is hidden.
 */
import { tileNum } from '../../world/query.js';

/** Walls lower than this (top minus foot, metres) do not hide a car. */
export const MIN_WALL = 2.5;
/** Points of a car body tested: roof height above its ground point, metres. */
const ROOF = 1.35;
const MID = 0.8;

export class Occlusion {
  /** @param {() => (import('../../world/query.js').QueryStore|null|undefined)} getStore */
  constructor(getStore) {
    this.getStore = getStore;
    /** Solid sets visited by the current ray (a set is listed under every tile its box touches). */
    this._seen = [];
    /** Segment tests made (for the statistics). */
    this.tests = 0;
  }

  /**
   * Does a tall wall stand between two world points?
   * @returns {boolean}
   */
  blocked(ax, ay, az, bx, by, bz) {
    const store = this.getStore();
    if (!store || !store.reach || store.reach.size === 0) return false;
    const T = store.T;
    const seen = this._seen;
    seen.length = 0;
    // the tiles the ray crosses (2D DDA over the tile grid; tile j runs north, i.e. -z)
    let i = Math.floor(ax / T);
    let j = Math.floor(-az / T);
    const i1 = Math.floor(bx / T);
    const j1 = Math.floor(-bz / T);
    const dx = bx - ax;
    const dn = -(bz - az);
    const si = dx > 0 ? 1 : -1;
    const sj = dn > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(T / dx) : Infinity;
    const tdn = dn !== 0 ? Math.abs(T / dn) : Infinity;
    let tmx = dx !== 0 ? ((dx > 0 ? (i + 1) * T : i * T) - ax) / dx : Infinity;
    let tmn = dn !== 0 ? ((dn > 0 ? (j + 1) * T : j * T) - -az) / dn : Infinity;
    for (let guard = 0; guard < 16; guard++) {
      const sets = store.reach.get(tileNum(i, j));
      if (sets) {
        for (let k = 0; k < sets.length; k++) {
          const s = sets[k];
          if (!s.segGrid || seen.indexOf(s) >= 0) continue;
          seen.push(s);
          if (this._set(s, ax - s.ox, ay, az - s.oz, bx - s.ox, by, bz - s.oz)) return true;
        }
      }
      if (i === i1 && j === j1) break;
      if (tmx < tmn) {
        if (tmx > 1) break;
        i += si;
        tmx += tdx;
      } else {
        if (tmn > 1) break;
        j += sj;
        tmn += tdn;
      }
    }
    return false;
  }

  /**
   * Are the front, the middle and the rear of a car body all hidden from `cam`?
   * @param {{x: number, y: number, z: number}} cam
   * @param {number} x @param {number} y @param {number} z centre of the footprint on the ground
   * @param {number} hx @param {number} hz unit heading @param {number} L length, metres
   */
  bodyHidden(cam, x, y, z, hx, hz, L) {
    const h = L * 0.5;
    if (!this.blocked(cam.x, cam.y, cam.z, x + hx * h, y + ROOF, z + hz * h)) return false;
    if (!this.blocked(cam.x, cam.y, cam.z, x - hx * h, y + ROOF, z - hz * h)) return false;
    return this.blocked(cam.x, cam.y, cam.z, x, y + MID, z);
  }

  /** The ray (local coordinates of the set) against the walls of one set: DDA through its segment grid. */
  _set(s, ax, ay, az, bx, by, bz) {
    const grid = s.segGrid;
    const segs = s.segs;
    const cell = grid.cell;
    const x0 = grid.minX;
    const z0 = grid.minZ;
    const x1 = x0 + grid.cols * cell;
    const z1 = z0 + grid.rows * cell;
    const dx = bx - ax;
    const dz = bz - az;
    // clip the ray to the grid's box
    let t0 = 0;
    let t1 = 1;
    if (dx !== 0) {
      // (min/max, not a destructuring swap: that may allocate an array per call in the unoptimised tiers)
      const ta = Math.min((x0 - ax) / dx, (x1 - ax) / dx);
      const tb = Math.max((x0 - ax) / dx, (x1 - ax) / dx);
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
    } else if (ax < x0 || ax > x1) return false;
    if (dz !== 0) {
      const ta = Math.min((z0 - az) / dz, (z1 - az) / dz);
      const tb = Math.max((z0 - az) / dz, (z1 - az) / dz);
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
    } else if (az < z0 || az > z1) return false;
    if (t0 > t1) return false;
    const px = ax + dx * t0;
    const pz = az + dz * t0;
    let c = Math.min(grid.cols - 1, Math.max(0, Math.floor((px - x0) / cell)));
    let r = Math.min(grid.rows - 1, Math.max(0, Math.floor((pz - z0) / cell)));
    const cEnd = Math.min(grid.cols - 1, Math.max(0, Math.floor((ax + dx * t1 - x0) / cell)));
    const rEnd = Math.min(grid.rows - 1, Math.max(0, Math.floor((az + dz * t1 - z0) / cell)));
    const sc = dx > 0 ? 1 : -1;
    const sr = dz > 0 ? 1 : -1;
    const tdc = dx !== 0 ? Math.abs(cell / dx) : Infinity;
    const tdr = dz !== 0 ? Math.abs(cell / dz) : Infinity;
    let tmc = dx !== 0 ? (x0 + (dx > 0 ? c + 1 : c) * cell - ax) / dx : Infinity;
    let tmr = dz !== 0 ? (z0 + (dz > 0 ? r + 1 : r) * cell - az) / dz : Infinity;
    const start = grid.start;
    const items = grid.items;
    const dy = by - ay;
    for (let guard = grid.cols + grid.rows + 2; guard > 0; guard--) {
      const ci = r * grid.cols + c;
      for (let k = start[ci], e = start[ci + 1]; k < e; k++) {
        const o = items[k] * 6;
        const foot = segs[o + 4];
        const top = segs[o + 5];
        if (top - foot < MIN_WALL) continue;
        const wx = segs[o];
        const wz = segs[o + 1];
        const ex = segs[o + 2] - wx;
        const ez = segs[o + 3] - wz;
        const den = dx * ez - dz * ex;
        if (den > -1e-9 && den < 1e-9) continue; // parallel
        const qx = wx - ax;
        const qz = wz - az;
        const t = (qx * ez - qz * ex) / den;
        if (t <= 0.002 || t >= 0.998) continue;
        const u = (qx * dz - qz * dx) / den;
        if (u < 0 || u > 1) continue;
        this.tests++;
        const y = ay + dy * t;
        if (y > foot + 0.05 && y < top - 0.05) return true;
      }
      if (c === cEnd && r === rEnd) break;
      if (tmc < tmr) {
        if (tmc > t1) break;
        c += sc;
        tmc += tdc;
      } else {
        if (tmr > t1) break;
        r += sr;
        tmr += tdr;
      }
      if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) break;
    }
    return false;
  }
}
