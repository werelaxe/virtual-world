/**
 * Chunk store: fetches and decodes the `.vwz` chunk files of the city off the main thread and keeps the
 * tiles they contain.
 *
 * A chunk is fetched, gunzipped (with the magic-byte fallback of `core/vwz.js`) and parsed inside a worker
 * (`tiles.loadChunk`), which hands every tile back as its own buffer of JSON bytes. Bytes are what the mesh
 * workers take, so building a tile never parses or copies a JSON tree on the main thread. A system that
 * needs the decoded tile calls `tileData` (or reads `tile.data` of a loaded tile, see tiles.js).
 *
 * Requests for the same chunk are de-duplicated while in flight; decoded chunks stay in a least-recently-used
 * cache.
 *
 * ```js
 * const bytes = await ctx.world.tiles.chunks.tileBytes(i, j);   // Uint8Array | null (no such tile)
 * const tile = await ctx.world.tiles.chunks.tileData(i, j);     // decoded Tile | null
 * ```
 */

const decoder = new TextDecoder();

/** Decode the JSON bytes of a tile. */
export function decodeTile(bytes) {
  return JSON.parse(decoder.decode(bytes));
}

export class ChunkStore {
  /**
   * @param {Object} opts
   * @param {import('../core/city.js').City} opts.city
   * @param {import('../core/workers.js').WorkerPool} opts.workers
   * @param {number} [opts.maxChunks] decoded chunks kept in memory (default 48)
   */
  constructor(opts) {
    this.city = opts.city;
    this.workers = opts.workers;
    this.maxChunks = opts.maxChunks || 48;
    /** @type {Map<string, {tiles: Map<string, Uint8Array>, bytes: number}>} least recently used first */
    this._cache = new Map();
    /** @type {Map<string, Promise<{tiles: Map<string, Uint8Array>, bytes: number}>>} */
    this._inflight = new Map();
    /** Chunk files fetched since start. */
    this.fetched = 0;
    /** Chunk files that failed to load. */
    this.failed = 0;
  }

  /**
   * Load a chunk.
   * @param {string} key `"<ci>_<cj>"`
   * @param {{priority?: number}} [opts] worker queue priority of the fetch (only the first caller's counts)
   * @returns {Promise<Map<string, Uint8Array>>} tile key -> JSON bytes; empty when the city has no such chunk
   */
  load(key, opts) {
    const hit = this._cache.get(key);
    if (hit) {
      this._cache.delete(key);
      this._cache.set(key, hit);
      return Promise.resolve(hit.tiles);
    }
    let p = this._inflight.get(key);
    if (!p) {
      if (!this.city.hasChunk(key)) return Promise.resolve(new Map());
      p = this.workers
        .call('tiles.loadChunk', { url: this.city.chunkUrl(key) }, { priority: ((opts && opts.priority) || 0) + 1e6 })
        .then(
          (res) => {
            const tiles = new Map();
            for (let k = 0; k < res.keys.length; k++) tiles.set(res.keys[k], res.tiles[k]);
            const entry = { tiles, bytes: res.bytes };
            this._inflight.delete(key);
            this._cache.set(key, entry);
            this.fetched++;
            this._evict();
            return entry;
          },
          (err) => {
            this._inflight.delete(key);
            this.failed++;
            throw err;
          },
        );
      this._inflight.set(key, p);
    }
    return p.then((entry) => entry.tiles);
  }

  /**
   * JSON bytes of a tile. Do not modify or transfer the returned array (send a copy to a worker).
   * @param {number} i @param {number} j @param {{priority?: number}} [opts]
   * @returns {Promise<Uint8Array|null>} null when the tile does not exist (outside the city, or empty)
   */
  async tileBytes(i, j, opts) {
    if (!this.city.hasTile(i, j)) return null;
    const tiles = await this.load(this.city.chunkKeyOf(i, j), opts);
    return tiles.get(`${i}_${j}`) || null;
  }

  /**
   * Decoded tile (parsed on the calling thread on every call: keep the result if you need it again).
   * @param {number} i @param {number} j @param {{priority?: number}} [opts]
   * @returns {Promise<Object|null>}
   */
  async tileData(i, j, opts) {
    const bytes = await this.tileBytes(i, j, opts);
    return bytes ? decodeTile(bytes) : null;
  }

  /**
   * Bytes of a tile when its chunk is in memory right now.
   * @returns {Uint8Array|null|undefined} undefined: the chunk is not loaded; null: loaded, no such tile
   */
  peek(i, j) {
    const entry = this._cache.get(this.city.chunkKeyOf(i, j));
    if (!entry) return undefined;
    return entry.tiles.get(`${i}_${j}`) || null;
  }

  /** Counters for the debug overlay. */
  stats() {
    let bytes = 0;
    for (const e of this._cache.values()) bytes += e.bytes;
    return { cached: this._cache.size, inflight: this._inflight.size, fetched: this.fetched, failed: this.failed, bytes };
  }

  /** Drop everything that is cached (tiles already handed out stay valid). */
  clear() {
    this._cache.clear();
  }

  _evict() {
    while (this._cache.size > this.maxChunks) {
      const oldest = this._cache.keys().next().value;
      this._cache.delete(oldest);
    }
  }
}
