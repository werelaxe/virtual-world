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
 * cache bounded by count and by bytes. A chunk that could not be loaded is remembered: until its retry time
 * (5 s after the first failure, doubling up to 60 s) every request for it fails at once with the same error,
 * which carries `retryAt` (`performance.now()` time) and `chunk`; so the 16 tiles of a missing chunk cost one
 * request per round, not 16.
 *
 * ```js
 * const bytes = await ctx.world.tiles.chunks.tileBytes(i, j);   // Uint8Array | null (no such tile)
 * const tile = await ctx.world.tiles.chunks.tileData(i, j);     // decoded Tile | null
 * ```
 */

import { currentRelief } from './relief.js';

const decoder = new TextDecoder();

/** First wait before a failed chunk is requested again; doubles with every failure up to RETRY_MAX_MS. */
const RETRY_MS = 5000;
const RETRY_MAX_MS = 60000;
/** A chunk is a download: give the worker more time than a mesh build gets before it is taken for dead. */
const LOAD_TIMEOUT_MS = 90000;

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
   * @param {number} [opts.maxBytes] bytes of tile JSON kept in memory (default 64 MiB); the chunk asked for
   *   last always stays
   * @param {() => number} [opts.now] clock in milliseconds (default `performance.now`)
   */
  constructor(opts) {
    this.city = opts.city;
    this.workers = opts.workers;
    this.maxChunks = opts.maxChunks || 48;
    this.maxBytes = opts.maxBytes || 64 * 1024 * 1024;
    this._now = opts.now || (() => performance.now());
    this._bytes = 0;
    /** @type {Map<string, {count: number, retryAt: number, error: Error}>} chunks that failed to load */
    this._failed = new Map();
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
      const bad = this._failed.get(key);
      if (bad && this._now() < bad.retryAt) return Promise.reject(bad.error);
      p = this.workers
        .call('tiles.loadChunk', { url: this.city.chunkUrl(key), relief: currentRelief().chunkPatch(key, this.city) }, { priority: ((opts && opts.priority) || 0) + 1e6, timeout: LOAD_TIMEOUT_MS })
        .then(
          (res) => {
            const tiles = new Map();
            for (let k = 0; k < res.keys.length; k++) tiles.set(res.keys[k], res.tiles[k]);
            const entry = { tiles, bytes: res.bytes || 0 };
            this._inflight.delete(key);
            this._failed.delete(key);
            this._cache.set(key, entry);
            this._bytes += entry.bytes;
            this.fetched++;
            this._evict();
            return entry;
          },
          (cause) => {
            this._inflight.delete(key);
            this.failed++;
            const err = cause instanceof Error ? cause : new Error(String(cause));
            const count = (bad ? bad.count : 0) + 1;
            err.chunk = key;
            err.retryAt = this._now() + Math.min(RETRY_MAX_MS, RETRY_MS * 2 ** (count - 1));
            this._failed.set(key, { count, retryAt: err.retryAt, error: err });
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

  /**
   * Counters for the debug overlay. `failed`: load attempts that failed since start; `failing`: chunks that
   * cannot be loaded right now (they are retried when a tile asks again after their wait).
   */
  stats() {
    return { cached: this._cache.size, inflight: this._inflight.size, fetched: this.fetched, failed: this.failed, failing: this._failed.size, bytes: this._bytes };
  }

  /** Drop everything that is cached (tiles already handed out stay valid) and forget the failures. */
  clear() {
    this._cache.clear();
    this._failed.clear();
    this._bytes = 0;
  }

  _evict() {
    while (this._cache.size > 1 && (this._cache.size > this.maxChunks || this._bytes > this.maxBytes)) {
      const oldest = this._cache.keys().next().value;
      this._bytes -= this._cache.get(oldest).bytes;
      this._cache.delete(oldest);
    }
  }
}
