/**
 * A raster of what lies where on one tile (DOM-free): land, roadway, water, buildings, and the kind of area on
 * the land. Street furniture and barriers ask it whether a spot is free pavement, which garden a fence closes,
 * which side of a wall is a yard.
 *
 * Plan coordinates as in the data: tile metres, x east, y north from the tile's south-west corner.
 */

import { tileWells, wellIslands } from '../roads/wells.js';

export const GROUND = Object.freeze({ LAND: 0, ROAD: 1, WATER: 2, BUILDING: 3, OUT: 255 });

/** Area classes (`areaAt`). */
export const AREA = Object.freeze({ NONE: 0, GARDEN: 1, GRASS: 2, PED: 3, PLAY: 4, PARKING: 5, WORK: 6, CEMETERY: 7, BUILD: 8 });

const AREA_OF = {
  park: AREA.GARDEN,
  garden: AREA.GARDEN,
  forest: AREA.GARDEN,
  scrub: AREA.GARDEN,
  cemetery: AREA.CEMETERY,
  grass: AREA.GRASS,
  flowerbed: AREA.GRASS,
  pedestrian: AREA.PED,
  footway: AREA.PED,
  steps: AREA.PED,
  platform: AREA.PED,
  pier: AREA.PED,
  playground: AREA.PLAY,
  pitch: AREA.PLAY,
  sand: AREA.PLAY,
  parking: AREA.PARKING,
  construction: AREA.BUILD,
  industrial: AREA.WORK,
  railway: AREA.WORK,
};

/** Building kinds that are roofs without walls: things stand under them. */
const OPEN_KINDS = new Set(['roof', 'carport', 'canopy', 'porch', 'balcony', 'bridge', 'tent']);

/**
 * Fill polygons (rings of tile centimetres, even-odd) into a raster.
 * @param {Uint8Array} grid @param {number} N cells per side @param {number} cell metres per cell
 * @param {ArrayLike<number>[]} rings @param {number} value
 */
export function fillRings(grid, N, cell, rings, value) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const r of rings) {
    for (let k = 1; k < r.length; k += 2) {
      const y = r[k] / 100;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const r0 = Math.max(0, Math.floor(minY / cell));
  const r1 = Math.min(N - 1, Math.floor(maxY / cell));
  if (r1 < r0) return;
  const rows = new Array(r1 - r0 + 1);
  for (let k = 0; k < rows.length; k++) rows[k] = [];
  for (const r of rings) {
    const n = r.length >> 1;
    for (let k = 0; k < n; k++) {
      const ax = r[2 * k] / 100;
      const ay = r[2 * k + 1] / 100;
      const q = (k + 1) % n;
      const bx = r[2 * q] / 100;
      const by = r[2 * q + 1] / 100;
      if (ay === by) continue;
      const ylo = Math.min(ay, by);
      const yhi = Math.max(ay, by);
      // rows whose centre line y = (row + 0.5) * cell lies in [ylo, yhi)
      const s = Math.max(r0, Math.ceil(ylo / cell - 0.5));
      const e = Math.min(r1, Math.ceil(yhi / cell - 0.5) - 1);
      for (let row = s; row <= e; row++) {
        const yc = (row + 0.5) * cell;
        rows[row - r0].push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      }
    }
  }
  for (let k = 0; k < rows.length; k++) {
    const xs = rows[k];
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    const base = (k + r0) * N;
    for (let m = 0; m + 1 < xs.length; m += 2) {
      const c0 = Math.max(0, Math.ceil(xs[m] / cell - 0.5));
      const c1 = Math.min(N - 1, Math.ceil(xs[m + 1] / cell - 0.5) - 1);
      for (let c = c0; c <= c1; c++) grid[base + c] = value;
    }
  }
}

export class TileMask {
  /**
   * @param {Object} tile decoded Tile of the data format
   * @param {number} T tile size, metres
   * @param {number} [cell] metres per cell (default 0.5)
   */
  constructor(tile, T, cell = 0.5) {
    this.T = T;
    this.cell = cell;
    this.N = Math.ceil(T / cell);
    const N = this.N;
    this.ground = new Uint8Array(N * N);
    this.area = new Uint8Array(N * N);
    const wells = tileWells(tile, T);
    if (wells.length) wellIslands(tile, wells);
    for (const r of tile.roads || []) if (r && r.p) fillRings(this.ground, N, cell, r.p, GROUND.ROAD);
    for (const w of tile.water || []) if (w && w.p) fillRings(this.ground, N, cell, w.p, GROUND.WATER);
    for (const a of tile.areas || []) {
      const code = AREA_OF[a && a.k];
      if (code && a.p) fillRings(this.area, N, cell, a.p, code);
    }
    for (const b of tile.buildings || []) {
      if (!b || !b.p || OPEN_KINDS.has(b.k)) continue;
      if (b.mh > 2.4) continue; // a volume in the air: the ground under it is free
      fillRings(this.ground, N, cell, b.p, GROUND.BUILDING);
    }
    // nothing stands in the stair well of an underpass
    for (const w of wells) fillRings(this.ground, N, cell, [w.ring], GROUND.BUILDING);
  }

  _idx(x, y) {
    const c = Math.floor(x / this.cell);
    const r = Math.floor(y / this.cell);
    if (c < 0 || r < 0 || c >= this.N || r >= this.N) return -1;
    return r * this.N + c;
  }

  /** GROUND code at a plan point (OUT beyond the tile). */
  at(x, y) {
    const i = this._idx(x, y);
    return i < 0 ? GROUND.OUT : this.ground[i];
  }

  /** AREA code at a plan point. */
  areaAt(x, y) {
    const i = this._idx(x, y);
    return i < 0 ? AREA.NONE : this.area[i];
  }

  /**
   * True when every cell within `r` of the point is land (not roadway, water or a building). Points beyond the
   * tile count as free (`outside` false makes them blocked).
   */
  free(x, y, r = 0, outside = true) {
    const cell = this.cell;
    const c0 = Math.floor((x - r) / cell);
    const c1 = Math.floor((x + r) / cell);
    const r0 = Math.floor((y - r) / cell);
    const r1 = Math.floor((y + r) / cell);
    for (let row = r0; row <= r1; row++) {
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || row < 0 || c >= this.N || row >= this.N) {
          if (!outside) return false;
          continue;
        }
        if (this.ground[row * this.N + c] !== GROUND.LAND) return false;
      }
    }
    return true;
  }

  /** True when the segment a-b crosses only land (sampled every half cell). */
  freeLine(ax, ay, bx, by, r = 0) {
    const L = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(L / (this.cell * 0.5)));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      if (!this.free(ax + (bx - ax) * t, ay + (by - ay) * t, r)) return false;
    }
    return true;
  }

  /**
   * Walk from a point along a direction until the ground is land and free within `r`; at most `max` metres.
   * @returns {number[]|null} [x, y] or null
   */
  nudge(x, y, dx, dy, r, max = 2) {
    for (let s = 0; s <= max + 1e-6; s += this.cell * 0.5) {
      const px = x + dx * s;
      const py = y + dy * s;
      if (this.free(px, py, r)) return [px, py];
    }
    return null;
  }
}
