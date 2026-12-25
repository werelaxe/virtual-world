/**
 * Tile streaming (system `tiles`, `ctx.world.tiles`): keeps the tiles around the camera loaded in two levels
 * of detail, `near` (full detail) and `mid` (cheaper), and gives every other world system a place to hang
 * its per-tile objects.
 *
 * ## Layers
 *
 * A layer builds one object per tile and level; the tile system decides when, shows the result, and removes
 * and disposes it when the tile goes away.
 *
 * ```js
 * const off = ctx.world.tiles.registerLayer({
 *   id: 'props',
 *   lods: ['near'],                              // levels the layer draws at: 'near', 'mid' or both
 *   async build(tile, lod, env) {                // -> Object3D | null, or a promise of one
 *     const data = tile.data;                    // decoded Tile of docs/data-format.md (main thread parse)
 *     const mesh = makeMesh(data.props);         // tile-local metres: x east, y up, z south from the SW corner
 *     return mesh;                               // added to tile.group, which sits at the tile's corner
 *   },
 *   dispose(object, tile, lod) {},               // optional; without it geometries are disposed for you
 * });
 * ```
 * - `tile.group` is at world `(i * T, 0, -j * T)`. A point of the data format at tile centimetres `(qx, qy)`
 *   is at local `(qx / 100, y, -qy / 100)`.
 * - `env.signal` aborts when the tile is no longer wanted, `env.priority` is the tile's load priority (pass both
 *   to `ctx.workers.call`). Heavy geometry belongs in a worker task: send `tile.bytes.slice()` (the tile as
 *   JSON bytes) and transfer it.
 * - `tile.share(lod, key, make)` memoises a promise per tile and level, so several layers can draw from one
 *   worker task (the ground layers do).
 * - When a tile changes level every layer is asked again. `build` may return the object it returned before
 *   (`tile.objects.get(id)`) to keep it.
 * - Default disposal: `geometry.dispose()` on every mesh of the object unless `geometry.userData.shared`;
 *   materials are never disposed unless `material.userData.perTile`. A layer with its own `dispose` is
 *   responsible for everything.
 * - A layer registered late is built for the tiles that are already shown. Registering an id again replaces
 *   the old layer (the water system replaces the placeholder `water` layer this way).
 * - One layer failing never blocks a tile: the error is logged, the tile shows without it.
 * - Optional `update(ctx)` on a layer runs every frame after the streaming step, for work between loads (the
 *   buildings layer refines what is close); an exception there is logged once and does not stop the others.
 * - A layer that is removed or replaced takes its objects with it, also from tiles that are still loading; an
 *   object is always disposed by the layer that built it.
 * - A per-tile layer costs one draw call per visible tile and level: about 30 tiles at `near`, but around 100
 *   visible (up to 220 from the air) at `mid`. Register at `near` only unless the mid ring really needs it.
 * - A built tile is shown whole, in one frame, against an upload allowance of 768 KB per millisecond of the
 *   scheduler budget (`perf.uploadBudget`): small tiles share a frame, a bigger one goes alone and the frames
 *   after it show nothing new until its bytes are paid off. Everything a tile shows is uploaded with it, so keep
 *   per-tile objects lean; a listener of `tile:loaded` runs in that same frame and must stay cheap (a few ms).
 *
 * ## Tiles that cannot be loaded
 *
 * A tile whose chunk or build fails is tried again after 5 s, then 10, 20, 40 and every 60 s. During the first
 * two attempts it still counts as `pending` (the engine stays busy, a screenshot waits: a file that was being
 * rewritten is there the second time). After that it is a hole: `stats.failed` counts it, the engine may go
 * idle, and the retries go on in the background.
 *
 * ## Events
 *
 * - `tile:loaded` `{ key, i, j, lod, prevLod, tile, data }`: the tile is now shown at `lod` (`prevLod` is the
 *   level it had, or null). `data` is the decoded tile (a getter: parsed on first use).
 * - `tile:unloaded` `{ key, i, j, lod, nextLod, tile }`: the tile is no longer shown at `lod`. `nextLod` null
 *   means it is gone; a change of level fires `tile:unloaded` (old) and then `tile:loaded` (new).
 * - `tiles:ready` `{ ms }`: once, when everything around the starting position has been loaded.
 *
 * ## The far level
 *
 * `lodOf(i, j)` / `isShown(i, j)` tell whether a tile is drawn here (at near or mid); a far system draws the
 * tiles for which it is false and listens to the two events to switch a tile over exactly when its
 * replacement appears or disappears. `midDistance` is where its own geometry has to begin.
 */
import { Group, Vector3 } from 'three';
import { ChunkStore, decodeTile } from './chunks.js';
import { createWorldMaterials } from './materials.js';
import { uploadBytes } from './meshdata.js';
import { QueryStore } from './query.js';
import { Ground } from './ground.js';
import { Collision } from './collision.js';
import { buildingsLayer } from './layers/buildings.js';
import { groundLayers } from './layers/ground.js';

/** Level names. */
export const LOD_NEAR = 'near';
export const LOD_MID = 'mid';

const EMPTY_MAP = new Map();
/** First wait before a failed tile is tried again; doubles with every failure up to RETRY_MAX_MS. */
const RETRY_MS = 5000;
const RETRY_MAX_MS = 60000;
/** Failed attempts after which a tile stops counting as pending and counts as failed (a hole). */
const HOLE_AFTER = 2;
const _dir = new Vector3();

/** One tile of the city while it is wanted or shown. Handed to layers and carried by the tile events. */
export class Tile {
  constructor(i, j, T) {
    this.i = i;
    this.j = j;
    /** `"<i>_<j>"` */
    this.key = `${i}_${j}`;
    /** World position of the south-west corner. */
    this.origin = { x: i * T, z: 0 - j * T };
    /** World rectangle. */
    this.bounds = { minX: i * T, maxX: (i + 1) * T, minZ: 0 - (j + 1) * T, maxZ: 0 - j * T };
    /** Parent of every layer object of this tile, positioned at `origin`. */
    this.group = new Group();
    this.group.name = `tile ${this.key}`;
    this.group.position.set(this.origin.x, 0, this.origin.z);
    this.group.matrixAutoUpdate = false;
    this.group.updateMatrix();
    /** Level shown right now: `'near'`, `'mid'` or null. @type {'near'|'mid'|null} */
    this.lod = null;
    /** Level the streaming wants. @type {'near'|'mid'|null} */
    this.want = null;
    /** The tile as UTF-8 JSON; null for a tile without content, undefined until fetched. @type {Uint8Array|null|undefined} */
    this.bytes = undefined;
    /** Layer id -> object shown. @type {Map<string, import('three').Object3D>} */
    this.objects = new Map();
    /** Distance from the camera to the tile at the last evaluation, metres. */
    this.distance = Infinity;
    /** Load priority (higher loads first). */
    this.priority = 0;
    this._data = null;
    this._weak = null;
    this._load = null;
    this._ready = null;
    this._shown = null;
    this._job = null;
    /** Failed loads in a row, and the time (`performance.now()`) before which it is not tried again. */
    this._fails = 0;
    this._retryAt = 0;
  }

  /**
   * The decoded Tile of the data format (parsed on first use; `{ i, j }` for a tile without content).
   * Kept while the tile is at near LOD; at mid LOD it may be parsed again later, so hold on to what you need.
   * @returns {Object}
   */
  get data() {
    if (this._data) return this._data;
    let d = this._weak ? this._weak.deref() : undefined;
    if (!d) {
      d = this.bytes ? decodeTile(this.bytes) : { i: this.i, j: this.j };
      if (this.lod === LOD_MID && typeof WeakRef !== 'undefined') this._weak = new WeakRef(d);
      else this._data = d;
    }
    return d;
  }

  /**
   * Results shared between layers for the level that is shown: key -> resolved value of `share`.
   * The built-in layers leave `'ground'` (meshes and `query`) and `'buildings'` (mesh, `solids`, `stats`) here.
   * @returns {Map<string, any>}
   */
  get results() {
    return this._shown ? this._shown.values : EMPTY_MAP;
  }

  /**
   * Run `make` once per tile and level and share the promise between layers.
   * @template T
   * @param {'near'|'mid'} lod the level being built (the `lod` argument of `build`)
   * @param {string} key
   * @param {() => T|Promise<T>} make
   * @returns {Promise<T>}
   */
  share(lod, key, make) {
    const scope = this._load && this._load.lod === lod ? this._load : this._shown && this._shown.lod === lod ? this._shown : null;
    if (!scope) return Promise.resolve().then(make);
    let p = scope.shared.get(key);
    if (!p) {
      p = Promise.resolve().then(make);
      scope.shared.set(key, p);
      p.then(
        (v) => scope.values.set(key, v),
        () => {},
      );
    }
    return p;
  }
}

function isAbort(err) {
  return !!err && err.name === 'AbortError';
}

function defaultDispose(object) {
  object.traverse((o) => {
    const g = o.geometry;
    if (g && !(g.userData && g.userData.shared)) g.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m.userData && m.userData.perTile) {
        for (const k in m) {
          const v = m[k];
          if (v && v.isTexture && !(v.userData && v.userData.shared)) v.dispose();
        }
        m.dispose();
      }
    }
    if ((o.isInstancedMesh || o.isBatchedMesh) && typeof o.dispose === 'function') o.dispose();
  });
}

export class Tiles {
  /**
   * @param {import('../core/engine.js').Ctx} ctx
   * @param {Object} [opts] for tests: stand-ins for what the constructor would create
   * @param {Object} [opts.chunks] chunk store (`tileBytes(i, j, {priority})`, `clear()`)
   * @param {Object} [opts.materials] shared materials
   * @param {() => number} [opts.now] clock in milliseconds (default `performance.now`)
   */
  constructor(ctx, opts = {}) {
    this.ctx = ctx;
    const city = ctx.city;
    this._now = opts.now || (() => performance.now());
    /** Tile size, metres. */
    this.tileSize = city.tileSize;
    /** Parent of every tile group. */
    this.root = new Group();
    this.root.name = 'tiles';
    this.root.matrixAutoUpdate = false;
    ctx.scene.add(this.root);
    /** Chunk files and tile bytes. */
    this.chunks = opts.chunks || new ChunkStore({ city, workers: ctx.workers });
    /** Materials of the built-in layers (see materials.js). @type {import('./materials.js').WorldMaterials} */
    this.materials = opts.materials || createWorldMaterials(ctx);
    /** Lookup data behind `ctx.world.ground` and `ctx.world.collision`. */
    this.query = new QueryStore(city.tileSize);
    /** @type {Map<string, Tile>} */
    this._tiles = new Map();
    /** @type {Map<string, Object>} */
    this._layers = new Map();
    /** The layer that built an object: the one that disposes it, whatever is registered under its id by then. */
    this._owner = new WeakMap();
    /** Objects that were disposed (a layer may hand the same object back from a later build). */
    this._gone = new WeakSet();
    this._inflight = 0;
    this._late = 0;
    this._busy = 0;
    this._evalAt = 0;
    this._evalPos = new Vector3(Infinity, 0, 0);
    this._evalDir = new Vector3();
    this._dirty = true;
    /** Upload bytes handed to the scheduler and not yet paid off by the per-frame allowance (see `_pump`). */
    this._bytesThisFrame = 0;
    this._t0 = this._now();
    this._wasPending = false;
    this._reported = new Set();
    this._disposed = false;
    this._off = [];
    /**
     * Counters. `tiles` kept, `near` / `mid` shown at that level, `pending` wanted but not shown yet
     * (`nearPending`: of those, the ones wanted at near), `failed` wanted but given up on for now after repeated
     * failures (holes in the picture; they are retried in the background and are not part of `pending`),
     * `loading` in flight, `commits` tiles put on screen so far, `workerMs` summed build time in the workers.
     * `nearReadyMs` / `initialLoadMs`: time from the start of the system until the detailed surroundings /
     * everything in range was on screen for the first time.
     */
    this.stats = { tiles: 0, near: 0, mid: 0, pending: 0, nearPending: 0, failed: 0, loading: 0, initialLoadMs: null, nearReadyMs: null, commits: 0, workerMs: 0 };
  }

  /* ------------------------------------------------------------------------------------------ layers */

  /**
   * Add a layer (see the header of this file for the contract).
   * @param {{id: string, lods: Array<'near'|'mid'>, build: Function, dispose?: Function}} layer
   * @returns {() => void} removes the layer again
   */
  registerLayer(layer) {
    if (!layer || typeof layer.id !== 'string' || typeof layer.build !== 'function') {
      throw new Error('tiles.registerLayer: a layer needs an id and a build function');
    }
    const lods = Array.isArray(layer.lods) && layer.lods.length ? layer.lods : [LOD_NEAR];
    if (this._layers.has(layer.id)) this.unregisterLayer(layer.id);
    const entry = { ...layer, lods, _src: layer };
    this._layers.set(layer.id, entry);
    // Tiles that are shown already get the new layer; tiles still loading are restarted so they include it.
    for (const tile of this._tiles.values()) {
      if (tile._load && lods.includes(tile._load.lod)) tile._load.ac.abort();
      if (tile._ready && lods.includes(tile._ready.lod)) this._discardReady(tile);
      if (tile.lod && lods.includes(tile.lod)) this._buildLate(tile, entry);
    }
    this._dirty = true;
    return () => {
      if (this._layers.get(layer.id) === entry) this.unregisterLayer(layer.id);
    };
  }

  /**
   * Remove a layer and everything it shows or has built: on the tiles that are shown, on those waiting to be
   * shown and on those still loading (a build of this layer that is running is discarded when it returns).
   */
  unregisterLayer(id) {
    const layer = this._layers.get(id);
    if (!layer) return;
    this._layers.delete(id);
    for (const tile of this._tiles.values()) {
      const obj = tile.objects.get(id);
      if (obj) {
        tile.objects.delete(id);
        tile.group.remove(obj);
        this._disposeObject(layer, obj, tile, tile.lod);
      }
      for (const load of [tile._ready, tile._load]) {
        if (!load) continue;
        const o = load.objects.get(id);
        if (!o) continue;
        load.objects.delete(id);
        if (o !== obj) this._disposeObject(layer, o, tile, load.lod);
      }
    }
  }

  /** The registered layer with this id (as passed to `registerLayer`), or undefined. */
  getLayer(id) {
    const l = this._layers.get(id);
    return l ? l._src : undefined;
  }

  /** Ids of the registered layers. */
  layerIds() {
    return [...this._layers.keys()];
  }

  /**
   * Replace one of the shared materials, also on the tiles that are shown.
   * @param {string} name key of `materials` (`building`, `land`, `road`, `area`, `water`, `bridge`)
   * @param {import('three').Material} material
   */
  setMaterial(name, material) {
    this.materials[name] = material;
    this.root.traverse((o) => {
      if (o.isMesh && o.userData.materialSlot === name) o.material = material;
    });
  }

  /* ----------------------------------------------------------------------------------------- queries */

  /** The tile record, when the tile is wanted or shown. @returns {Tile|undefined} */
  get(i, j) {
    return this._tiles.get(`${i}_${j}`);
  }

  /** @param {string} key `"<i>_<j>"` @returns {Tile|undefined} */
  getByKey(key) {
    return this._tiles.get(key);
  }

  /** The tile record at a world point. @returns {Tile|undefined} */
  at(x, z) {
    return this._tiles.get(this.ctx.city.tileKeyAt(x, z));
  }

  /** Level a tile is shown at: `'near'`, `'mid'` or null. */
  lodOf(i, j) {
    const t = this._tiles.get(`${i}_${j}`);
    return t ? t.lod : null;
  }

  /** Level shown at a world point. */
  lodAt(x, z) {
    const t = this.at(x, z);
    return t ? t.lod : null;
  }

  /** True when the tile is drawn by this system (at near or mid): the far level must not draw it. */
  isShown(i, j) {
    const t = this._tiles.get(`${i}_${j}`);
    return !!(t && t.lod);
  }

  /** Call `fn(tile)` for every tile that is shown. */
  forEach(fn) {
    for (const t of this._tiles.values()) if (t.lod) fn(t);
  }

  /** Radius of the near level, metres (setting `tiles.nearDistance`). */
  get nearDistance() {
    return this.ctx.settings.get('tiles.nearDistance');
  }

  /** Radius of the mid level, metres (setting `tiles.midDistance`): buildings beyond it are the far level's. */
  get midDistance() {
    return Math.max(this.ctx.settings.get('tiles.midDistance'), this.nearDistance + this.tileSize);
  }

  /** Tiles that are wanted but not shown at the wanted level yet. */
  get pending() {
    return this.stats.pending;
  }

  /** Resolves when every wanted tile is shown (immediately when nothing is pending). @returns {Promise<void>} */
  whenLoaded() {
    return new Promise((resolve) => {
      const check = () => {
        if (!this._dirty && this.stats.pending === 0 && this._late === 0) resolve();
        else setTimeout(check, 50);
      };
      check();
    });
  }

  /** Re-evaluate which tiles are wanted on the next frame (after a teleport or a settings change). */
  refresh() {
    this._dirty = true;
  }

  /* -------------------------------------------------------------------------------------- per frame */

  update() {
    const ctx = this.ctx;
    // while the camera flies to a street (opening.js) the city loads round that street, not round the camera
    const focus = ctx.world ? ctx.world.viewFocus : null;
    const cam = focus ? focus.position : ctx.camera.position;
    const now = this._now();
    if (focus) _dir.copy(focus.direction);
    else ctx.camera.getWorldDirection(_dir);
    this._bytesThisFrame = Math.max(0, this._bytesThisFrame - this._uploadBudget());
    if (
      this._dirty ||
      now - this._evalAt > 250 ||
      cam.distanceToSquared(this._evalPos) > 16 ||
      _dir.dot(this._evalDir) < 0.966
    ) {
      this._evaluate(cam, _dir, now);
      this._evalAt = now;
      this._evalPos.copy(cam);
      this._evalDir.copy(_dir);
      this._dirty = false;
    }
    this._pump(now);
    // A layer may keep something up to date between loads with an optional `update(ctx)` (buildings: relief).
    for (const layer of this._layers.values()) {
      if (typeof layer.update !== 'function') continue;
      try {
        layer.update(ctx);
      } catch (err) {
        this._report(`update of layer "${layer.id}"`, err);
      }
    }

    // Busy while anything wanted is not on screen yet.
    const s = this.stats;
    const pending = s.pending + this._late;
    if (pending > 0 && !this._busy) this._busy = ctx.engine.busy.begin('tiles');
    else if (pending === 0 && this._busy) {
      ctx.engine.busy.end(this._busy);
      this._busy = 0;
    }
    if (pending > 0) this._wasPending = true;
    else if (s.initialLoadMs === null && (this._wasPending || now - this._t0 > 1000)) {
      s.initialLoadMs = Math.round(now - this._t0);
      if (s.nearReadyMs === null) s.nearReadyMs = s.initialLoadMs;
      ctx.events.emit('tiles:ready', { ms: s.initialLoadMs });
    }
    // The detailed surroundings are complete well before the last distant tile.
    if (s.nearReadyMs === null && this._wasPending && s.nearPending === 0) s.nearReadyMs = Math.round(now - this._t0);
  }

  _evaluate(cam, dir, now) {
    const city = this.ctx.city;
    const T = this.tileSize;
    const nearD = this.nearDistance;
    const midD = this.midDistance;
    const reach = midD * 1.06 + 30 + T;
    const r = city.tileRange;
    const i0 = Math.max(r.iMin, Math.floor((cam.x - reach) / T));
    const i1 = Math.min(r.iMax, Math.floor((cam.x + reach) / T));
    const j0 = Math.max(r.jMin, Math.floor((-cam.z - reach) / T));
    const j1 = Math.min(r.jMax, Math.floor((-cam.z + reach) / T));
    // Above the roofs the radii count in 3D: from high up there is no point in street-level detail.
    const up = Math.max(0, cam.y - 40);
    const fl = Math.hypot(dir.x, dir.z) || 1;
    const fx = dir.x / fl;
    const fz = dir.z / fl;

    for (const tile of this._tiles.values()) tile._seen = false;
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        if (!city.hasTile(i, j)) continue;
        const minX = i * T;
        const maxZ = -j * T;
        const dx = Math.max(minX - cam.x, 0, cam.x - (minX + T));
        const dz = Math.max(maxZ - T - cam.z, 0, cam.z - maxZ);
        const d = Math.sqrt(dx * dx + dz * dz + up * up);
        const key = `${i}_${j}`;
        let tile = this._tiles.get(key);
        const cur = tile ? tile.lod || (tile._load ? tile._load.lod : tile._ready ? tile._ready.lod : null) : null;
        let want = null;
        if (d < nearD || (cur === LOD_NEAR && d < nearD * 1.1 + 20)) want = LOD_NEAR;
        else if (d < midD || (cur && d < midD * 1.06 + 30)) want = LOD_MID;
        if (!want) continue;
        if (!tile) {
          tile = new Tile(i, j, T);
          this._tiles.set(key, tile);
        }
        tile._seen = true;
        tile.want = want;
        tile.distance = d;
        // Nearest first, and what the camera looks at before what is behind it.
        const vx = minX + T / 2 - cam.x;
        const vz = maxZ - T / 2 - cam.z;
        const front = d < T * 0.75 || vx * fx + vz * fz > 0.25 * Math.hypot(vx, vz);
        tile.priority = -(d * (front ? 1 : 1.7) + (want === LOD_MID ? 150 : 0));
      }
    }

    let near = 0;
    let mid = 0;
    let pending = 0;
    let nearPending = 0;
    let failed = 0;
    for (const tile of this._tiles.values()) {
      if (!tile._seen) tile.want = null;
      const want = tile.want;
      if (tile._load && tile._load.lod !== want) tile._load.ac.abort();
      if (tile._ready && tile._ready.lod !== want) this._discardReady(tile);
      if (want === null) {
        if (tile.lod) this._unload(tile);
        if (!tile._load) this._tiles.delete(tile.key);
        continue;
      }
      if (tile.lod === LOD_NEAR) near++;
      else if (tile.lod === LOD_MID) mid++;
      if (tile.lod !== want) {
        // Failing again and again: a hole, no longer something the engine waits for.
        if (tile._fails >= HOLE_AFTER) failed++;
        else {
          pending++;
          if (want === LOD_NEAR) nearPending++;
        }
      }
    }
    const s = this.stats;
    s.tiles = this._tiles.size;
    s.near = near;
    s.mid = mid;
    s.pending = pending;
    s.nearPending = nearPending;
    s.failed = failed;
  }

  /** Start loads, best first, a few at a time so that a turn of the head can still reorder the rest. */
  _startLoads(now) {
    const max = Math.max(6, this.ctx.workers.size * 4);
    if (this._inflight >= max) return;
    let cands = null;
    for (const tile of this._tiles.values()) {
      if (!tile.want || tile.want === tile.lod || tile._load || tile._ready) continue;
      if (tile._retryAt > now) continue;
      (cands || (cands = [])).push(tile);
    }
    if (!cands) return;
    cands.sort((a, b) => b.priority - a.priority);
    for (let k = 0; k < cands.length && this._inflight < max; k++) this._startLoad(cands[k], cands[k].want);
  }

  _pump(now) {
    this._startLoads(now);

    // Show what is ready: scheduler jobs, admitted against a per-frame upload allowance. A tile bigger than the
    // allowance still goes alone, and the frames after it pay it back before the next one is admitted: a 15 MB
    // near tile is followed by a few frames without tile uploads, not by another big tile in the next frame.
    const budget = this._uploadBudget();
    let ready = null;
    for (const tile of this._tiles.values()) if (tile._ready && !tile._job) (ready || (ready = [])).push(tile);
    if (ready) {
      ready.sort((a, b) => b.priority - a.priority);
      for (const tile of ready) {
        if (this._bytesThisFrame > 0 && this._bytesThisFrame + tile._ready.bytes > budget) break;
        this._bytesThisFrame += tile._ready.bytes;
        tile._job = this.ctx.scheduler.add(() => this._commit(tile), { priority: tile.priority, label: `tile ${tile.key}` });
      }
    }
  }

  /** Bytes of new geometry the tiles may hand to the GPU per frame: 768 KB per millisecond of the scheduler budget. */
  _uploadBudget() {
    return Math.max(1, this.ctx.scheduler.budgetMs) * 768 * 1024;
  }

  /* ---------------------------------------------------------------------------------------- loading */

  async _startLoad(tile, lod) {
    const load = { lod, ac: new AbortController(), shared: new Map(), values: new Map(), objects: new Map(), bytes: 0 };
    tile._load = load;
    this._inflight++;
    this.stats.loading = this._inflight;
    const signal = load.ac.signal;
    try {
      if (tile.bytes === undefined) {
        const bytes = await this.chunks.tileBytes(tile.i, tile.j, { priority: tile.priority });
        if (tile.bytes === undefined) tile.bytes = bytes;
      }
      if (signal.aborted) return;
      const layers = [...this._layers.values()].filter((l) => l.lods.includes(lod));
      await Promise.all(layers.map((layer) => this._buildLayer(tile, layer, lod, load)));
      if (signal.aborted) {
        this._disposeLoad(tile, load);
        return;
      }
      for (const obj of load.objects.values()) load.bytes += uploadBytes(obj);
      for (const v of load.values.values()) if (v && v.stats && v.stats.ms) this.stats.workerMs += v.stats.ms;
      tile._fails = 0;
      tile._retryAt = 0;
      tile._ready = load;
    } catch (err) {
      this._disposeLoad(tile, load);
      if (!isAbort(err) && !signal.aborted) {
        // Try again later, a little later each time; a chunk that failed says when it may be asked for again.
        const now = this._now();
        tile._fails++;
        const wait = Math.min(RETRY_MAX_MS, RETRY_MS * 2 ** (tile._fails - 1));
        tile._retryAt = Math.max(now + wait, (err && err.retryAt) || 0);
        // one line per cause: the 16 tiles of a missing chunk fail with the same message
        this._report(`tile ${tile.key}`, err, `tile: ${err && err.message}`);
      }
    } finally {
      if (tile._load === load) tile._load = null;
      this._inflight--;
      this.stats.loading = this._inflight;
      this._dirty = true;
      // Keep the workers fed between frames (a slow frame must not idle them).
      if (!this._disposed) this._startLoads(this._now());
    }
  }

  async _buildLayer(tile, layer, lod, load) {
    try {
      const obj = await layer.build(tile, lod, { signal: load.ac.signal, priority: tile.priority });
      if (!obj || !obj.isObject3D) return;
      if (this._layers.get(layer.id) !== layer) {
        // The layer was removed or replaced while it was building: its object belongs nowhere.
        if (!this._gone.has(obj)) this._disposeObject(layer, obj, tile, lod);
        return;
      }
      this._owner.set(obj, layer);
      load.objects.set(layer.id, obj);
    } catch (err) {
      if (!isAbort(err) && !load.ac.signal.aborted) this._report(`layer "${layer.id}"`, err);
    }
  }

  /** A layer registered after the tile was shown. */
  async _buildLate(tile, layer) {
    const lod = tile.lod;
    this._late++;
    try {
      const obj = await layer.build(tile, lod, { signal: new AbortController().signal, priority: tile.priority });
      if (!obj || !obj.isObject3D) return;
      if (tile.lod !== lod || this._layers.get(layer.id) !== layer) {
        this._disposeObject(layer, obj, tile, lod);
        return;
      }
      const old = tile.objects.get(layer.id);
      if (old && old !== obj) {
        tile.group.remove(old);
        this._disposeObject(layer, old, tile, lod);
      }
      this._owner.set(obj, layer);
      tile.objects.set(layer.id, obj);
      tile.group.add(obj);
      obj.updateMatrix();
      obj.updateMatrixWorld(true);
    } catch (err) {
      if (!isAbort(err)) this._report(`layer "${layer.id}"`, err);
    } finally {
      this._late--;
    }
  }

  _commit(tile) {
    tile._job = null;
    const ready = tile._ready;
    if (!ready) return;
    if (ready.lod !== tile.want) {
      this._discardReady(tile);
      return;
    }
    tile._ready = null;
    const prev = tile.lod;
    const events = this.ctx.events;
    for (const [id, obj] of tile.objects) {
      if (ready.objects.get(id) === obj) continue;
      tile.group.remove(obj);
      this._disposeObject(this._layers.get(id), obj, tile, prev);
    }
    if (prev) {
      tile.lod = null;
      events.emit('tile:unloaded', { key: tile.key, i: tile.i, j: tile.j, lod: prev, nextLod: ready.lod, tile });
    }
    for (const obj of ready.objects.values()) {
      if (obj.parent !== tile.group) tile.group.add(obj);
      obj.updateMatrix();
    }
    tile.objects = ready.objects;
    tile._shown = ready;
    tile.lod = ready.lod;
    if (ready.lod === LOD_MID && tile._data) {
      // Mid tiles do not pin their decoded JSON.
      if (typeof WeakRef !== 'undefined') tile._weak = new WeakRef(tile._data);
      tile._data = null;
    }
    if (!tile.group.parent) this.root.add(tile.group);
    tile.group.updateMatrixWorld(true);
    this.stats.commits++;
    this._dirty = true;
    events.emit('tile:loaded', {
      key: tile.key,
      i: tile.i,
      j: tile.j,
      lod: tile.lod,
      prevLod: prev,
      tile,
      get data() {
        return tile.data;
      },
    });
  }

  _unload(tile) {
    const prev = tile.lod;
    if (!prev) return;
    this.root.remove(tile.group);
    for (const [id, obj] of tile.objects) {
      tile.group.remove(obj);
      this._disposeObject(this._layers.get(id), obj, tile, prev);
    }
    tile.objects = new Map();
    tile.lod = null;
    tile._shown = null;
    tile._data = null;
    tile._weak = null;
    this.ctx.events.emit('tile:unloaded', { key: tile.key, i: tile.i, j: tile.j, lod: prev, nextLod: null, tile });
  }

  _discardReady(tile) {
    const ready = tile._ready;
    if (!ready) return;
    tile._ready = null;
    if (tile._job) {
      tile._job.cancel();
      tile._job = null;
    }
    this._disposeLoad(tile, ready);
  }

  /** Dispose what a load built, except objects that are on screen (a layer may hand back the shown object). */
  _disposeLoad(tile, load) {
    for (const [id, obj] of load.objects) {
      if (tile.objects.get(id) === obj) continue;
      this._disposeObject(this._layers.get(id), obj, tile, load.lod);
    }
    load.objects.clear();
  }

  /**
   * Dispose an object of a layer. The layer that built the object does it (after a replacement the layer
   * registered under the same id is another one, with another idea of what its objects are); `layer` is the
   * fallback for an object nobody is on record for.
   */
  _disposeObject(layer, obj, tile, lod) {
    const owner = this._owner.get(obj) || layer;
    this._owner.delete(obj);
    this._gone.add(obj);
    try {
      if (owner && typeof owner.dispose === 'function') owner.dispose(obj, tile, lod);
      else defaultDispose(obj);
    } catch (err) {
      this._report(`dispose of layer "${owner ? owner.id : '?'}"`, err);
    }
  }

  /** Log an error once per `key` (default: once per `what` and message). */
  _report(what, err, key) {
    const msg = key || `${what}: ${err && err.message}`;
    if (this._reported.has(msg)) return;
    this._reported.add(msg);
    console.error(`[tiles] ${what} failed:`, err);
  }

  dispose() {
    this._disposed = true;
    for (const off of this._off) off();
    this._off = [];
    for (const tile of this._tiles.values()) {
      if (tile._load) tile._load.ac.abort();
      this._discardReady(tile);
      this._unload(tile);
    }
    this._tiles.clear();
    this._layers.clear();
    this.ctx.scene.remove(this.root);
    if (this._busy) this.ctx.engine.busy.end(this._busy);
    this._busy = 0;
    for (const m of Object.values(this.materials)) m.dispose();
    this.chunks.clear();
  }
}

function defineSettings(settings) {
  settings.define({
    key: 'tiles.nearDistance',
    label: 'Дальность детальной прорисовки',
    description: 'В этом радиусе город строится со всеми подробностями',
    category: 'Графика',
    type: 'range',
    min: 150,
    max: 1500,
    step: 50,
    unit: 'м',
    default: 600,
    presets: { low: 300, medium: 450, high: 600, ultra: 900 },
  });
  settings.define({
    key: 'tiles.midDistance',
    label: 'Дальность прорисовки зданий',
    description: 'До этого расстояния здания рисуются отдельными объёмами с крышами, дальше — силуэтом',
    category: 'Графика',
    type: 'range',
    min: 500,
    max: 5000,
    step: 100,
    unit: 'м',
    default: 2000,
    presets: { low: 900, medium: 1400, high: 2000, ultra: 3000 },
  });
}

/** @type {Tiles|null} */
let tiles = null;

export default {
  id: 'tiles',
  deps: [],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    defineSettings(ctx.settings);
    tiles = new Tiles(ctx);
    const city = ctx.city;
    await ctx.workers.broadcast('tiles.setup', {
      style: city.style,
      tileSize: city.tileSize,
      curbHeight: city.curbHeight,
      waterLevel: city.waterLevel,
    });

    // Ground and collision follow the tiles that are shown.
    const store = tiles.query;
    const T = city.tileSize;
    tiles._off.push(
      ctx.events.on('tile:loaded', (e) => {
        const ground = e.tile.results.get('ground');
        store.setGround(e.i, e.j, ground ? ground.query : null, e.lod === LOD_NEAR);
        const b = e.lod === LOD_NEAR ? e.tile.results.get('buildings') : null;
        if (b && b.solids) store.addSolids(`b:${e.key}`, e.i * T, -e.j * T, b.solids.segs, b.solids.segGrid, b.solids.tris, b.solids.triGrid);
        else store.removeSolids(`b:${e.key}`);
      }),
      ctx.events.on('tile:unloaded', (e) => {
        if (e.nextLod) return; // the level change is handled by the tile:loaded that follows
        store.removeGround(e.i, e.j);
        store.removeSolids(`b:${e.key}`);
      }),
      ctx.events.on('player:teleport', () => tiles && tiles.refresh()),
      ctx.settings.onChange('tiles.nearDistance', () => tiles && tiles.refresh()),
      ctx.settings.onChange('tiles.midDistance', () => tiles && tiles.refresh()),
    );
    const prevGround = ctx.world.ground;
    const prevCollision = ctx.world.collision;
    ctx.world.ground = new Ground(store, city);
    ctx.world.collision = new Collision(store);
    tiles._off.push(() => {
      ctx.world.ground = prevGround;
      ctx.world.collision = prevCollision;
    });

    tiles.registerLayer(buildingsLayer(ctx, tiles));
    for (const layer of groundLayers(ctx, tiles)) tiles.registerLayer(layer);

    ctx.world.tiles = tiles;
  },

  update() {
    if (tiles) tiles.update();
  },

  dispose() {
    if (!tiles) return;
    const ctx = tiles.ctx;
    tiles.dispose();
    if (ctx.world.tiles === tiles) ctx.world.tiles = null;
    tiles = null;
  },
};
