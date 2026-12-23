/**
 * The columns the street lamps draw on the water at night.
 *
 * In photographs of the canals and the Neva after dark the water is black (4-18 of 255) and every lamp near it stands
 * on it as one long, broken, warm column. The planar reflection holds only the lamp's own small globe, and the mean of
 * a few lamps (the light maps on the ground) cannot say where one lamp is. So the water shader gets the lamps
 * themselves: the ones within `BANK` metres of the water, sorted into `BINS` compass sectors round the camera. A column
 * lies in the vertical plane through the eye and its lamp, so a pixel only asks the sector of its own direction,
 * `PER_BIN` lamps; a lamp stands in the sectors beside its own too, as far as its column is wide. The shader
 * (material.js) turns each into the glint of a rough mirror, checks the shore field for houses in between, and lets
 * the waves break it up.
 *
 * Reads `ctx.world.lamps` (tiles with their `lights`, `version`). No allocation per frame.
 */
import { DataTexture, FloatType, NearestFilter, RGBAFormat, RepeatWrapping, ClampToEdgeWrapping } from 'three';
import { LIGHT_RGB, LIGHT_STRIDE } from '../lamps/catalog.js';

/** Compass sectors round the camera (1.4 degrees each) and lamps kept in one, the nearest first. */
export const BINS = 256;
export const PER_BIN = 6;
/** A lamp further inland than this (metres) stands behind the first houses or their pavement. */
export const BANK = 16;
/** Lamps further from the camera than this draw nothing (metres). */
export const RANGE = 1100;
/** A lamp nearer than this (metres) draws a column wider than two sectors to each side. */
const NEAR = 80;

/**
 * The lamps of a tile that the water can mirror (pure): x, y, z, group, intensity, threshold of each.
 * @param {Float32Array} lights records of `LIGHT_STRIDE` (lamps/catalog.js)
 * @param {(x: number, z: number) => number} shore metres to the bank, positive on water
 * @returns {Float32Array} 6 floats a lamp
 */
export function lampsByWater(lights, shore) {
  const out = [];
  for (let o = 0; o + LIGHT_STRIDE <= lights.length; o += LIGHT_STRIDE) {
    if (!(lights[o + 4] > 40) || !(shore(lights[o], lights[o + 2]) > -BANK)) continue; // a small flood over a door is no street lamp
    out.push(lights[o], lights[o + 1], lights[o + 2], lights[o + 5], lights[o + 4], lights[o + 6]);
  }
  return new Float32Array(out);
}

export class LampColumns {
  constructor() {
    /** Rows 0..PER_BIN-1: x, y, z, intensity (0 = none); the next PER_BIN rows: linear colour, half width in radians. */
    this.data = new Float32Array(BINS * PER_BIN * 2 * 4);
    this.dist = new Float32Array(BINS * PER_BIN);
    const t = new DataTexture(this.data, BINS, PER_BIN * 2, RGBAFormat, FloatType);
    t.name = 'water-lamp-columns';
    t.minFilter = t.magFilter = NearestFilter;
    t.wrapS = RepeatWrapping;
    t.wrapT = ClampToEdgeWrapping;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    this.texture = t;
    this.near = new WeakMap();
    this.x = this.z = 1e9;
    this.version = -1;
    this.on = -1;
    /** Lamps in the texture now. */
    this.count = 0;
  }

  /**
   * Once a frame.
   * @param {{x: number, y: number, z: number}} cam
   * @param {number} lampsOn `uLampsOn`
   * @param {{tiles: Map<string, {lights: Float32Array}>, version: number}|null} lamps `ctx.world.lamps`
   * @param {((x: number, z: number) => number)|null} shore metres to the bank, null until it is known
   * @returns {number} how strong the columns are, 0 = none
   */
  update(cam, lampsOn, lamps, shore) {
    if (!(lampsOn > 0.003) || !lamps || !lamps.tiles || !shore) return 0;
    const moved = Math.abs(cam.x - this.x) + Math.abs(cam.z - this.z) > 0.25;
    if (moved || lamps.version !== this.version || Math.abs(lampsOn - this.on) > 0.01) this._sort(cam, lampsOn, lamps, shore);
    return this.count ? Math.min(1, lampsOn * 1.5) : 0;
  }

  _sort(cam, lampsOn, lamps, shore) {
    this.x = cam.x;
    this.z = cam.z;
    this.version = lamps.version;
    this.on = lampsOn;
    const { data, dist } = this;
    dist.fill(1e9);
    data.fill(0);
    let n = 0;
    for (const rec of lamps.tiles.values()) {
      const L = rec.lights;
      if (!L || !L.length) continue;
      let own = this.near.get(L);
      if (!own) this.near.set(L, (own = lampsByWater(L, shore)));
      for (let o = 0; o < own.length; o += 6) {
        const dx = own[o] - cam.x;
        const dz = own[o + 2] - cam.z;
        const d = dx * dx + dz * dz;
        if (d > RANGE * RANGE || !(lampsOn > own[o + 5])) continue;
        const mid = Math.floor(((Math.atan2(dz, dx) / 6.283185307 + 1) % 1) * BINS);
        // the column of a near lamp is seen steeply and so is wider: up to 5.6 degrees to each side. The shader fades
        // the glint out within this width, or a column that the waves push aside ends in a straight edge
        const w = 2 + Math.min(2, Math.floor(NEAR / Math.max(1, Math.sqrt(d))));
        for (let b = mid - w; b <= mid + w; b++) this._put(own, o, d, (b + BINS) % BINS, (w * 6.283185307) / BINS);
        n++;
      }
    }
    this.count = n;
    this.texture.needsUpdate = true;
  }

  /** Adds lamp `o` of `own` to a sector, which keeps its nearest PER_BIN in order. */
  _put(own, o, d, bin, half) {
    const { data, dist } = this;
    let k = PER_BIN - 1;
    if (dist[k * BINS + bin] <= d) return;
    while (k > 0 && dist[(k - 1) * BINS + bin] > d) {
      this._copy((k - 1) * BINS + bin, k * BINS + bin);
      k--;
    }
    const at = k * BINS + bin;
    dist[at] = d;
    const c = LIGHT_RGB[own[o + 3] | 0] || LIGHT_RGB[0];
    data[at * 4] = own[o];
    data[at * 4 + 1] = own[o + 1];
    data[at * 4 + 2] = own[o + 2];
    data[at * 4 + 3] = own[o + 4];
    const q = (at + BINS * PER_BIN) * 4;
    data[q] = c[0];
    data[q + 1] = c[1];
    data[q + 2] = c[2];
    data[q + 3] = half;
  }

  _copy(a, b) {
    const { data, dist } = this;
    dist[b] = dist[a];
    const half = BINS * PER_BIN;
    for (let i = 0; i < 4; i++) {
      data[b * 4 + i] = data[a * 4 + i];
      data[(b + half) * 4 + i] = data[(a + half) * 4 + i];
    }
  }

  dispose() {
    this.texture.dispose();
  }
}
