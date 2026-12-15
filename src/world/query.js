/**
 * The lookup data behind `ctx.world.ground` and `ctx.world.collision`: per tile, what the mesh workers
 * returned next to the meshes (see geom/terrain.js `GroundQuery`, geom/buildings.js `BuildingSolids`).
 * No three.js here, so the unit tests can fill a store by hand.
 *
 * Buildings are not clipped to tiles: a wall or a roof may reach into the neighbouring tiles. Every set of
 * solids is therefore listed under each tile its bounding box touches (`solidsAt`).
 */

/** Numeric key of a tile, valid for |i|, |j| < 32768. */
export function tileNum(i, j) {
  return (i + 32768) * 65536 + (j + 32768);
}

/**
 * @typedef {Object} SolidSet
 * @property {number} ox world x of the local origin
 * @property {number} oz world z of the local origin
 * @property {Float32Array} segs wall segments `x1, z1, x2, z2, y0, y1`, local metres
 * @property {import('./geom/grid.js').ItemGrid|null} segGrid
 * @property {Float32Array|null} tris walkable triangles (9 numbers each), local metres
 * @property {import('./geom/grid.js').ItemGrid|null} triGrid
 * @property {number[]} keys tiles this set is listed under
 */

/**
 * @typedef {Object} GroundEntry
 * @property {number} i @property {number} j
 * @property {import('./geom/terrain.js').GroundQuery|null} query null for a tile without ground data
 * @property {boolean} near true when the buildings of the tile are known too (near LOD)
 */

export class QueryStore {
  /** @param {number} tileSize metres */
  constructor(tileSize) {
    this.T = tileSize;
    /** @type {Map<number, GroundEntry>} */
    this.ground = new Map();
    /** @type {Map<number, SolidSet[]>} */
    this.reach = new Map();
    /** @type {Map<string, SolidSet>} */
    this._sets = new Map();
    /** Bumped on every change, for caches. */
    this.version = 0;
  }

  /**
   * Set the ground data of a tile (replaces what was there).
   * @param {number} i @param {number} j
   * @param {import('./geom/terrain.js').GroundQuery|null} query
   * @param {boolean} near
   */
  setGround(i, j, query, near) {
    this.ground.set(tileNum(i, j), { i, j, query: query || null, near: !!near });
    this.removeSolids(`g:${i}_${j}`);
    if (query && query.segs && query.segs.length) {
      this.addSolids(`g:${i}_${j}`, i * this.T, -j * this.T, query.segs, query.segGrid, null, null);
    }
    this.version++;
  }

  /** Forget the ground data of a tile. */
  removeGround(i, j) {
    this.ground.delete(tileNum(i, j));
    this.removeSolids(`g:${i}_${j}`);
    this.version++;
  }

  /**
   * Add a set of solids under an id (replaces a set with the same id).
   * @param {string} id
   * @param {number} ox world x of the local origin @param {number} oz world z of the local origin
   * @param {Float32Array} segs @param {import('./geom/grid.js').ItemGrid|null} segGrid
   * @param {Float32Array|null} tris @param {import('./geom/grid.js').ItemGrid|null} triGrid
   */
  addSolids(id, ox, oz, segs, segGrid, tris, triGrid) {
    this.removeSolids(id);
    if (!segGrid && !triGrid) return;
    /** @type {SolidSet} */
    const set = { ox, oz, segs, segGrid, tris, triGrid, keys: [] };
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (const g of [segGrid, triGrid]) {
      if (!g) continue;
      minX = Math.min(minX, g.minX);
      minZ = Math.min(minZ, g.minZ);
      maxX = Math.max(maxX, g.minX + g.cols * g.cell);
      maxZ = Math.max(maxZ, g.minZ + g.rows * g.cell);
    }
    const T = this.T;
    const i0 = Math.floor((ox + minX - 1) / T);
    const i1 = Math.floor((ox + maxX + 1) / T);
    const j0 = Math.floor(-(oz + maxZ + 1) / T);
    const j1 = Math.floor(-(oz + minZ - 1) / T);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const key = tileNum(i, j);
        let list = this.reach.get(key);
        if (!list) {
          list = [];
          this.reach.set(key, list);
        }
        list.push(set);
        set.keys.push(key);
      }
    }
    this._sets.set(id, set);
    this.version++;
  }

  /** Remove a set of solids. */
  removeSolids(id) {
    const set = this._sets.get(id);
    if (!set) return;
    this._sets.delete(id);
    for (const key of set.keys) {
      const list = this.reach.get(key);
      if (!list) continue;
      const k = list.indexOf(set);
      if (k >= 0) list.splice(k, 1);
      if (list.length === 0) this.reach.delete(key);
    }
    this.version++;
  }

  /** Ground entry of the tile that contains a world point. @returns {GroundEntry|undefined} */
  groundAt(x, z) {
    return this.ground.get(tileNum(Math.floor(x / this.T), Math.floor(-z / this.T)));
  }

  /** Solid sets that may touch the tile that contains a world point. @returns {SolidSet[]|undefined} */
  solidsAt(x, z) {
    return this.reach.get(tileNum(Math.floor(x / this.T), Math.floor(-z / this.T)));
  }
}
