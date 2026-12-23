/**
 * The eye in the shade: how far the picture opens up when most of what is in view stands in the shadow of the houses.
 *
 * The automatic exposure of atmosphere.js knows the hour and the weather, not the place. On a clear day it is set for
 * a sunlit street, and a lane that lies in shade from wall to wall came out as a dark board under a blue sky. An eye
 * (and a camera) that stands in such a lane opens up by about half a stop, and closes again when the sun comes back
 * into view. Measured on photographs (docs/style/life.md 9.3): asphalt in the shade reads about 55-60 of 255 in frames
 * of open shade, 45-50 in frames that are mostly sunlit.
 *
 * How: a fixed fan of view rays (`COLS` x `ROWS`, the middle of the frame and the ground before the feet) is marched
 * over the heights of the city (`ctx.world.ground.heightAt`: ground and roofs). From where a ray lands a second one is
 * marched towards the sun. The share of landing points without sun drives the exposure, up to `SHADE_EV` stops. A few
 * rays a frame are enough; a picture (`engine.shot`) and a teleport take them all at once.
 *
 * It costs no draw call and no read-back, works on every preset, and is off when the sun is behind cloud or down.
 */
import { clamp, smoothstep } from '../core/geo.js';

/** Most the exposure opens in full shade, stops [E]. */
export const SHADE_EV = 0.55;
export const COLS = 6;
export const ROWS = 4;
const N = COLS * ROWS;
/** Rays marched per frame. */
const PER_FRAME = 2;
/** How far a view ray looks, metres. */
const REACH = 160;
/** No roof that throws a shadow into a street stands higher than this over the point, metres. */
const TOP = 45;

/**
 * Opening of the exposure (a factor, 1 .. 2^SHADE_EV) for a share of shade in view.
 * @param {number} shade 0..1 @param {number} sun 0..1 how much of a sunny day it is
 */
export function shadeExposure(shade, sun) {
  return Math.pow(2, SHADE_EV * smoothstep(0.45, 0.92, clamp(shade, 0, 1)) * clamp(sun, 0, 1));
}

/**
 * March a ray over the heights. Returns the distance at which it first goes under them (refined to about half a metre), or
 * -1 when it does not within `reach`.
 * @param {(x: number, z: number) => number} height
 */
export function marchHeights(height, ox, oy, oz, dx, dy, dz, start, grow, reach) {
  let t0 = 0;
  let t = start;
  while (t < reach) {
    const h = height(ox + dx * t, oz + dz * t);
    if (oy + dy * t < h) {
      for (let k = 0; k < 7 && t - t0 > 0.5; k++) {
        const m = 0.5 * (t0 + t);
        if (oy + dy * m < height(ox + dx * m, oz + dz * m)) t = m;
        else t0 = m;
      }
      return t0;
    }
    t0 = t;
    t = t * grow + 0.4;
  }
  return -1;
}

export class EyeAdaptation {
  constructor() {
    /** Per ray: 1 lands in the shade, 0 in the sun, -1 meets only sky. */
    this.rays = new Float32Array(N).fill(-1);
    this.next = 0;
    /** Share of shade among the rays that landed. */
    this.shade = 0;
    /** The factor in use. */
    this.factor = 1;
    this._fresh = true;
    this._x = 1e9;
    this._z = 1e9;
    this._e = null;
  }

  _ray(i, cam, sun, height) {
    const c = i % COLS;
    const r = (i / COLS) | 0;
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const nx = (-0.8 + (1.6 * (c + 0.5)) / COLS) * tan * cam.aspect;
    // from the feet to a little above the horizon of a level view
    const ny = (-0.9 + (1.2 * (r + 0.5)) / ROWS) * tan;
    const e = cam.matrixWorld.elements;
    let dx = e[0] * nx + e[4] * ny - e[8];
    let dy = e[1] * nx + e[5] * ny - e[9];
    let dz = e[2] * nx + e[6] * ny - e[10];
    const l = Math.hypot(dx, dy, dz);
    if (!(l > 1e-6)) return -1;
    dx /= l;
    dy /= l;
    dz /= l;
    const x = e[12];
    const y = e[13];
    const z = e[14];
    const t = marchHeights(height, x, y, z, dx, dy, dz, 1.2, 1.22, REACH);
    if (t < 0) return -1;
    const px = x + dx * t;
    const pz = z + dz * t;
    const py = Math.max(y + dy * t, height(px, pz)) + 0.1;
    const s = marchHeights(height, px, py, pz, sun.x, sun.y, sun.z, 1.2, 1.18, TOP / Math.max(sun.y, 0.05));
    return s < 0 ? 0 : 1;
  }

  /**
   * One frame. Returns the factor for the exposure.
   * @param {number} dt seconds
   * @param {import('three').PerspectiveCamera} cam
   * @param {{x: number, y: number, z: number}} sunDir unit vector to the sun
   * @param {number} sunny 0..1 how much direct sun there is
   * @param {((x: number, z: number) => number)|null} height topmost surface at a world point
   * @param {boolean} [whole] take every ray in this frame and do not ease
   */
  update(dt, cam, sunDir, sunny, height, whole = false) {
    const sun = sunny * smoothstep(0.02, 0.1, sunDir.y);
    if (!height || !(sun > 0.01) || !cam || !(cam.fov > 0)) {
      this._fresh = true;
      this.factor += (1 - this.factor) * (whole ? 1 : 1 - Math.exp(-dt / 1.5));
      return this.factor;
    }
    const e = cam.matrixWorld.elements;
    const jump = Math.abs(e[12] - this._x) + Math.abs(e[14] - this._z) > 30;
    this._x = e[12];
    this._z = e[14];
    const all = whole || jump || this._fresh;
    this._fresh = false;
    for (let k = 0; k < (all ? N : PER_FRAME); k++) {
      this.rays[this.next] = this._ray(this.next, cam, sunDir, height);
      this.next = (this.next + 1) % N;
    }
    let dark = 0;
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (this.rays[i] < 0) continue;
      dark += this.rays[i];
      n++;
    }
    // a view with little but sky is metered by the sky
    this.shade = n ? (dark / n) * smoothstep(0, 6, n) : 0;
    const want = shadeExposure(this.shade, sun);
    // the eye closes faster than it opens
    const tau = want > this.factor ? 1.8 : 0.7;
    this.factor += (want - this.factor) * (all ? 1 : 1 - Math.exp(-dt / tau));
    if (!Number.isFinite(this.factor)) this.factor = 1;
    return this.factor;
  }
}
