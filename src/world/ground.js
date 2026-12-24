/**
 * `ctx.world.ground`: heights and kinds of the walkable surface, from the lookup data of the loaded tiles.
 *
 * ```js
 * const y = ctx.world.ground.heightAt(x, z, feetY + 0.55);   // surface at or below a height
 * const s = ctx.world.ground.surfaceAt(x, z, feetY + 0.55);  // { type, y, surface, material, bridge, loaded } (reused!)
 * const m = ctx.world.ground.materialAt(x, z, feetY + 0.55); // 'asphalt' | 'setts' | 'slabs' | 'gravel' | 'grass' | 'earth' | 'metal' | 'wood' | 'water'
 * ```
 * Surfaces: the roadway (y = 0), raised land (y = curbHeight), the bed of rivers and canals (below
 * `waterLevel`: whoever falls in wades), bridge decks (the shared profile of world/bridges.js) and, in tiles at
 * near LOD, the roofs of buildings, so that a flying player can land on a roof and walk on it.
 *
 * Fast enough for hundreds of calls per frame: one map lookup for the tile, one grid cell for the ground
 * polygon, and only then the few decks and roofs that are actually above the point. Nothing is allocated.
 */
import { classify, triHeightAt } from './geom/grid.js';
import { SURFACES, WATER_BED_DEPTH, WATER_KINDS } from './geom/terrain.js';
import { deckProfile } from './bridges.js';
import { closestOnPolyline } from '../core/geo.js';
import { tileNum } from './query.js';
import { materialName } from './roads/surfaces.js';
import { rampHeight } from './roads/ramps.js';
import { wellHeight, wellHit } from './roads/wells.js';

const _hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };

function inRings(rings, x, y) {
  let inside = false;
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
      const yi = ring[i + 1];
      const yj = ring[j + 1];
      if (yi > y !== yj > y && x < ((ring[j] - ring[i]) * (y - yi)) / (yj - yi) + ring[i]) inside = !inside;
    }
  }
  return inside;
}

/**
 * @typedef {Object} SurfaceInfo
 * @property {'none'|'land'|'road'|'water'|'deck'|'roof'} type what the surface is; `none` where no tile is loaded
 * @property {number} y world y of the surface (for `water`: the bed; the water surface is `ctx.city.waterLevel`)
 * @property {string|null} surface road surface (`asphalt`, `sett`, ...) on roads, water kind on water, else null
 * @property {string} material what the feet stand on, for footsteps: one of `GROUND_MATERIALS` of
 *   world/roads/surfaces.js (`asphalt`, `setts`, `slabs`, `gravel`, `grass`, `earth`, `metal`, `wood`, `water`)
 * @property {number} bridge bridge id when `type` is `deck`, else 0
 * @property {boolean} water true when the ground under the point is water (also under a deck)
 * @property {boolean} loaded false where no tile is loaded
 */

export class Ground {
  /**
   * @param {import('./query.js').QueryStore} store
   * @param {{tileSize: number, curbHeight: number, waterLevel: number}} city
   */
  constructor(store, city) {
    this.store = store;
    this.T = city.tileSize;
    this.curb = city.curbHeight;
    this.waterLevel = city.waterLevel;
    /** World y of the bed of rivers and canals. */
    this.bedLevel = city.waterLevel - WATER_BED_DEPTH;
    this._key = -1;
    this._entry = undefined;
    this._reach = undefined;
    this._version = -1;
    /** @type {SurfaceInfo} */
    this._info = { type: 'none', y: 0, surface: null, material: 'asphalt', bridge: 0, water: false, loaded: false };
    // results of _sample
    this._type = 0; // 0 none, 1 land, 2 road, 3 water, 4 deck, 5 roof
    this._attr = 0;
    this._bridge = 0;
    this._water = false;
    /** True when the last height asked for lies on the stairs of an underpass (src/world/roads/wells.js). */
    this.inWell = false;
    /** There: metres left to the doors at the foot. */
    this.wellLeft = 0;
  }

  /**
   * World y of the walkable surface at a world point.
   * @param {number} x @param {number} z
   * @param {number} [y] reference height: the highest surface at or below it is returned (the lowest one when
   *   all are above). Omitted: the topmost surface
   * @returns {number} always finite; 0 where no tile is loaded
   */
  heightAt(x, z, y) {
    return this._sample(x, z, y === undefined ? Infinity : y + 1e-3);
  }

  /**
   * The surface at a world point, as `heightAt` picks it, with its kind.
   * @param {number} x @param {number} z @param {number} [y]
   * @param {SurfaceInfo} [out] default: one shared object, overwritten by the next call
   * @returns {SurfaceInfo}
   */
  surfaceAt(x, z, y, out = this._info) {
    out.y = this._sample(x, z, y === undefined ? Infinity : y + 1e-3);
    const t = this._type;
    out.type = t === 1 ? 'land' : t === 2 ? 'road' : t === 3 ? 'water' : t === 4 ? 'deck' : t === 5 ? 'roof' : 'none';
    out.surface = t === 2 ? SURFACES[this._attr] : t === 3 ? WATER_KINDS[this._attr] : null;
    out.material = this._material(x, z, t);
    out.bridge = t === 4 ? this._bridge : 0;
    out.water = this._water;
    out.loaded = t !== 0;
    return out;
  }

  /**
   * What the surface at a world point is made of, for footsteps and tyre noise.
   * @param {number} x @param {number} z @param {number} [y] as for `heightAt`
   * @returns {string} one of `GROUND_MATERIALS` (world/roads/surfaces.js)
   */
  materialAt(x, z, y) {
    return this.surfaceAt(x, z, y).material;
  }

  /** Material name at a point that `_sample` has just classified as type `t`. */
  _material(x, z, t) {
    if (t === 3) return 'water';
    if (t === 5) return 'metal'; // roofs are sheet metal
    const q = this._entry && this._entry.query;
    if (!q) return 'asphalt';
    if (t === 4) {
      for (let d = 0; d < q.decks.length; d++) if (q.decks[d].id === this._bridge) return materialName(q.decks[d].mat || 0);
      return 'asphalt';
    }
    const T = this.T;
    const qx = (x - Math.floor(x / T) * T) * 100;
    const qy = (-z - Math.floor(-z / T) * T) * 100;
    if (t === 2) {
      const p = q.polyMat ? classify(q.grid, qx, qy) : -1;
      return p >= 0 ? materialName(q.polyMat[p]) : 'asphalt';
    }
    if (q.matGrid) {
      const p = classify(q.matGrid, qx, qy);
      if (p >= 0) return materialName(q.matAttr[p]);
    }
    return 'asphalt';
  }

  /**
   * True when the ground at a point is final: its tile is loaded at near LOD (ground, decks and roofs known).
   * @param {number} x @param {number} z
   */
  isLoaded(x, z) {
    const e = this.store.groundAt(x, z);
    return !!(e && e.near);
  }

  /** True when the tile at a point has ground data at all (near or mid LOD). */
  hasGround(x, z) {
    return !!this.store.groundAt(x, z);
  }

  _sample(x, z, limit) {
    const T = this.T;
    const i = Math.floor(x / T);
    const j = Math.floor(-z / T);
    const key = tileNum(i, j);
    const store = this.store;
    if (key !== this._key || store.version !== this._version) {
      this._key = key;
      this._version = store.version;
      this._entry = store.ground.get(key);
      this._reach = store.reach.get(key);
    }
    const e = this._entry;
    let best = -Infinity;
    let lowest = Infinity;
    let type = 0;
    let lowType = 0;
    let attr = 0;
    let bridge = 0;
    let water = false;
    this.inWell = false;

    if (!e || !e.query) {
      // No ground data: the plane y = 0, so that nothing falls through the world while tiles load.
      best = lowest = 0;
      type = lowType = e ? 1 : 0;
    } else {
      const q = e.query;
      const qx = (x - i * T) * 100;
      const qy = (-z - j * T) * 100;
      const p = classify(q.grid, qx, qy);
      let base;
      let baseType;
      if (p < 0) {
        // land; lower at the dropped kerbs of the crossings
        base = q.ramps && q.ramps.length ? rampHeight(q.ramps, qx / 100, qy / 100, this.curb) : this.curb;
        baseType = 1;
        if (q.wells) {
          const h = wellHeight(q.wells, qx / 100, qy / 100, this.curb);
          if (h === h) {
            base = h;
            this.inWell = true;
            this.wellLeft = wellHit.left;
          }
        }
      } else if (q.polyKind[p] === 1) {
        base = 0;
        baseType = 2;
        attr = q.polyAttr[p];
      } else {
        base = this.bedLevel;
        baseType = 3;
        attr = q.polyAttr[p];
        water = true;
      }
      lowest = base;
      lowType = baseType;
      if (base <= limit) {
        best = base;
        type = baseType;
      }
      const decks = q.decks;
      for (let d = 0; d < decks.length; d++) {
        const deck = decks[d];
        const bb = deck.bbox;
        if (qx < bb[0] || qx > bb[2] || qy < bb[1] || qy > bb[3]) continue;
        if (!inRings(deck.rings, qx, qy)) continue;
        closestOnPolyline(x, -z, deck.ax, _hit);
        const h = deckProfile(deck, _hit.s, this.curb);
        if (h <= limit && h >= best) {
          best = h;
          type = 4;
          bridge = deck.id;
        }
        if (h < lowest) {
          lowest = h;
          lowType = 4;
          bridge = deck.id;
        }
      }
    }

    const reach = this._reach;
    if (reach !== undefined) {
      for (let r = 0; r < reach.length; r++) {
        const s = reach[r];
        if (!s.triGrid) continue;
        const h = triHeightAt(s.triGrid, s.tris, x - s.ox, z - s.oz, limit);
        if (h > best) {
          best = h;
          type = 5;
        }
      }
    }

    this._attr = attr;
    this._bridge = bridge;
    this._water = water;
    if (best === -Infinity) {
      this._type = lowType;
      return lowest;
    }
    this._type = type;
    return best;
  }
}
