/**
 * City service (`ctx.city`): the manifest of the baked data plus coordinate, tile and chunk maths.
 * Follows docs/data-format.md. No three.js dependency.
 *
 * Coordinate spaces:
 * - geographic: `lat`, `lon` in degrees;
 * - planar: `e`, `n` metres east / north of `manifest.origin`;
 * - world: `(x, y, z) = (e, up, -n)`;
 * - tile local: integer centimetres from the tile's south-west corner: `e = i*T + qx/100`, `n = j*T + qy/100`.
 */
import { createProjection, tileKey, parseTileKey, DEG2RAD, RAD2DEG, wrapDeg } from './geo.js';
import { fetchJson, fetchVwz } from './vwz.js';

/**
 * @typedef {Object} Landmark
 * @property {string} id
 * @property {string} name
 * @property {number} lat
 * @property {number} lon
 * @property {number} e
 * @property {number} n
 * @property {number} x world x
 * @property {number} z world z
 * @property {{lat: number, lon: number, alt?: number, yaw?: number, pitch?: number}} [view] optional curated
 *   viewpoint (same meaning as the `pos` / `look` URL parameters)
 */

/**
 * @typedef {Object} Pose
 * @property {number} x world x
 * @property {number} z world z
 * @property {number|undefined} alt height of the eye in metres: undefined, or up to 3 -> standing on the
 *   ground (eye height = alt, default 1.7); above 3 -> flying with the camera at world y = alt
 * @property {number} yaw compass degrees (0 = north, 90 = east)
 * @property {number} pitch degrees, positive looks up
 */

export class City {
  /**
   * @param {Object} manifest parsed `manifest.json`
   * @param {Object} opts
   * @param {string} opts.baseUrl absolute URL of the `data/` directory, with a trailing slash
   * @param {string} [opts.id] directory name of the city (defaults to `manifest.id`)
   * @param {Array<{id: string, name: {ru: string, en: string}}>} [opts.list] content of `cities.json`
   * @param {Error|null} [opts.error] set when the real manifest could not be loaded and this is a stand-in
   */
  constructor(manifest, opts) {
    /** The raw manifest. */
    this.manifest = manifest;
    /** City id = name of the data directory. @type {string} */
    this.id = opts.id || manifest.id;
    /** @type {{ru: string, en: string}} */
    this.name = manifest.name || { ru: manifest.id, en: manifest.id };
    /** Content of `cities.json` when it was loaded at start (no `city` parameter), else empty; see `loadCityList`. */
    this.list = opts.list || [];
    this.baseUrl = opts.baseUrl;
    /** The city module (src/cities/index.js): what shared code has to know about this city and cannot read from its data. Set by main.js before the systems start. */
    this.mod = opts.mod || {};
    /** Set when the manifest failed to load: the city is an empty stand-in. @type {Error|null} */
    this.error = opts.error || null;
    /** @type {{lat: number, lon: number}} */
    this.origin = manifest.origin;
    /** Tile size in metres (T). */
    this.tileSize = manifest.tileSize || 250;
    /** Tiles per chunk side (C). */
    this.chunkTiles = manifest.chunkTiles || 4;
    this.waterLevel = manifest.waterLevel !== undefined ? manifest.waterLevel : -2.6;
    this.curbHeight = manifest.curbHeight !== undefined ? manifest.curbHeight : 0.15;
    /** Planar bounds of the data, metres. @type {{minE: number, minN: number, maxE: number, maxN: number}} */
    this.bounds = manifest.bounds || { minE: -1000, minN: -1000, maxE: 1000, maxN: 1000 };
    /** Inclusive tile index range. @type {{iMin: number, iMax: number, jMin: number, jMax: number}} */
    this.tileRange = manifest.tileRange || { iMin: 0, iMax: -1, jMin: 0, jMax: -1 };
    /** Keys `"ci_cj"` of the chunk files that exist. @type {Set<string>} */
    this.chunks = new Set(manifest.chunks || []);
    this.timezoneOffsetHours = manifest.timezoneOffsetHours !== undefined ? manifest.timezoneOffsetHours : 0;
    this.style = manifest.style || {};
    this.sim = manifest.sim || {};
    this._proj = createProjection(this.origin.lat, this.origin.lon);
    /** @type {Landmark[]} */
    this.landmarks = (manifest.landmarks || []).map((l) => {
      const p = this._proj.project(l.lat, l.lon);
      const e = l.e !== undefined ? l.e : p.e;
      const n = l.n !== undefined ? l.n : p.n;
      return { ...l, e, n, x: e, z: 0 - n };
    });
  }

  /* ------------------------------------------------------------------------------------- coordinates */

  /**
   * Geographic to planar.
   * @param {number} lat @param {number} lon @param {{e: number, n: number}} [out]
   * @returns {{e: number, n: number}}
   */
  project(lat, lon, out) {
    return this._proj.project(lat, lon, out);
  }

  /**
   * Planar to geographic.
   * @param {number} e @param {number} n @param {{lat: number, lon: number}} [out]
   * @returns {{lat: number, lon: number}}
   */
  unproject(e, n, out) {
    return this._proj.unproject(e, n, out);
  }

  /**
   * Geographic to world. `out` may be a THREE.Vector3.
   * @param {number} lat @param {number} lon @param {number} [y]
   * @param {{x: number, y: number, z: number}} [out]
   * @returns {{x: number, y: number, z: number}}
   */
  toWorld(lat, lon, y = 0, out = { x: 0, y: 0, z: 0 }) {
    out.x = (lon - this._proj.lon0) * this._proj.kE;
    out.y = y;
    out.z = 0 - (lat - this._proj.lat0) * this._proj.kN; // "0 -" keeps -0 out of the results
    return out;
  }

  /**
   * World to geographic.
   * @param {number} x @param {number} z @param {{lat: number, lon: number}} [out]
   * @returns {{lat: number, lon: number}}
   */
  fromWorld(x, z, out) {
    return this._proj.unproject(x, -z, out);
  }

  /** True when the world point lies inside the data bounds (grown by `margin` metres). */
  inBounds(x, z, margin = 0) {
    const b = this.bounds;
    return x >= b.minE - margin && x <= b.maxE + margin && -z >= b.minN - margin && -z <= b.maxN + margin;
  }

  /* ------------------------------------------------------------------------------------------- tiles */

  /**
   * Tile indices of a world point.
   * @param {number} x @param {number} z @param {{i: number, j: number}} [out]
   * @returns {{i: number, j: number}}
   */
  tileAt(x, z, out = { i: 0, j: 0 }) {
    out.i = Math.floor(x / this.tileSize);
    out.j = Math.floor(-z / this.tileSize) + 0;
    return out;
  }

  /** Key `"<i>_<j>"` of a tile (also used for chunks: `"<ci>_<cj>"`). */
  tileKey(i, j) {
    return tileKey(i, j);
  }

  /** Key of the tile that contains a world point. */
  tileKeyAt(x, z) {
    return tileKey(Math.floor(x / this.tileSize), Math.floor(-z / this.tileSize));
  }

  /**
   * Parse a tile or chunk key.
   * @param {string} key @param {{i: number, j: number}} [out]
   * @returns {{i: number, j: number}}
   */
  parseKey(key, out) {
    return parseTileKey(key, out);
  }

  /**
   * World position of the south-west corner of a tile: tile-local centimetres (qx, qy) map to
   * `x = origin.x + qx / 100`, `z = origin.z - qy / 100`.
   * @param {number} i @param {number} j @param {{x: number, z: number}} [out]
   * @returns {{x: number, z: number}}
   */
  tileOrigin(i, j, out = { x: 0, z: 0 }) {
    out.x = i * this.tileSize;
    out.z = 0 - j * this.tileSize;
    return out;
  }

  /**
   * World-space rectangle of a tile.
   * @returns {{minX: number, maxX: number, minZ: number, maxZ: number}}
   */
  tileBounds(i, j, out = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }) {
    const T = this.tileSize;
    out.minX = i * T;
    out.maxX = (i + 1) * T;
    out.maxZ = 0 - j * T;
    out.minZ = 0 - (j + 1) * T;
    return out;
  }

  /**
   * Chunk indices of a tile: `(floor(i / C), floor(j / C))`.
   * @param {number} i @param {number} j @param {{ci: number, cj: number}} [out]
   * @returns {{ci: number, cj: number}}
   */
  chunkOf(i, j, out = { ci: 0, cj: 0 }) {
    out.ci = Math.floor(i / this.chunkTiles);
    out.cj = Math.floor(j / this.chunkTiles);
    return out;
  }

  /** Key `"<ci>_<cj>"` of the chunk that holds tile (i, j). */
  chunkKeyOf(i, j) {
    return tileKey(Math.floor(i / this.chunkTiles), Math.floor(j / this.chunkTiles));
  }

  /** True when a chunk file with this key exists. */
  hasChunk(key) {
    return this.chunks.has(key);
  }

  /** True when tile (i, j) is inside the tile range and its chunk file exists (the tile may still be empty). */
  hasTile(i, j) {
    const r = this.tileRange;
    if (i < r.iMin || i > r.iMax || j < r.jMin || j > r.jMax) return false;
    return this.chunks.has(this.chunkKeyOf(i, j));
  }

  /* -------------------------------------------------------------------------------------------- data */

  /**
   * Absolute URL of a file of this city: `dataUrl('far.vwz')`, `dataUrl('chunks/-1_0.vwz')`.
   * Absolute, so it can be handed to a worker.
   * @param {string} path relative to `data/<id>/`
   * @returns {string}
   */
  dataUrl(path) {
    // A host that cannot serve `.vwz` gets a build whose manifest says `"plainData": true`: every `.vwz`
    // file is then stored uncompressed under the same name with `.json` (scripts/host-build.mjs).
    if (this.manifest && this.manifest.plainData && path.endsWith('.vwz')) path = `${path.slice(0, -4)}.json`;
    return `${this.baseUrl}${this.id}/${path}`;
  }

  /** Absolute URL of a chunk file. @param {string} key `"<ci>_<cj>"` */
  chunkUrl(key) {
    return this.dataUrl(`chunks/${key}.vwz`);
  }

  /**
   * Fetch and parse a JSON file of this city on the calling thread.
   * @param {string} path @returns {Promise<any>}
   */
  fetchJson(path) {
    return fetchJson(this.dataUrl(path));
  }

  /**
   * Fetch and decode a `.vwz` file of this city on the calling thread (prefer a worker task for chunks).
   * @param {string} path @returns {Promise<any>}
   */
  fetchVwz(path) {
    return fetchVwz(this.dataUrl(path));
  }

  /* ------------------------------------------------------------------------------- landmarks, poses */

  /** @param {string} id @returns {Landmark|undefined} */
  landmark(id) {
    const key = String(id).toLowerCase();
    return this.landmarks.find((l) => l.id === key);
  }

  /**
   * A pose from which a landmark is seen. Uses the landmark's curated `view` when the city config has one;
   * otherwise an aerial view from the south-east (safe before any geometry is known: never inside a building).
   * @param {string} id
   * @returns {Pose|null}
   */
  landmarkPose(id) {
    const l = this.landmark(id);
    if (!l) return null;
    if (l.view && Number.isFinite(l.view.lat) && Number.isFinite(l.view.lon)) {
      const w = this.toWorld(l.view.lat, l.view.lon);
      const alt = l.view.alt;
      let yaw = l.view.yaw;
      if (!Number.isFinite(yaw)) yaw = wrapDeg(Math.atan2(l.x - w.x, -(l.z - w.z)) * RAD2DEG);
      return { x: w.x, z: w.z, alt, yaw, pitch: Number.isFinite(l.view.pitch) ? l.view.pitch : 0 };
    }
    const bearing = 135 * DEG2RAD; // stand to the south-east: lit facades for most of the day
    const dist = 220;
    const alt = 90;
    const x = l.x + Math.sin(bearing) * dist;
    const z = l.z - Math.cos(bearing) * dist;
    const yaw = wrapDeg(Math.atan2(l.x - x, -(l.z - z)) * RAD2DEG);
    const pitch = -Math.atan2(alt - 25, dist) * RAD2DEG;
    return { x, z, alt, yaw, pitch };
  }

  /**
   * The spawn pose of the manifest (or the origin).
   * @returns {Pose}
   */
  spawnPose() {
    const s = this.manifest.spawn;
    if (s && Number.isFinite(s.lat) && Number.isFinite(s.lon)) {
      const w = this.toWorld(s.lat, s.lon);
      return { x: w.x, z: w.z, alt: undefined, yaw: s.yaw || 0, pitch: s.pitch || 0 };
    }
    return { x: 0, z: 0, alt: undefined, yaw: 0, pitch: 0 };
  }
}

/** An empty stand-in manifest, used when the real one cannot be loaded so that the engine still starts. */
function standInManifest(id) {
  return {
    format: 1,
    id,
    name: { ru: id, en: id },
    origin: { lat: 59.93903, lon: 30.31577 },
    bounds: { minE: -1000, minN: -1000, maxE: 1000, maxN: 1000 },
    tileSize: 250,
    chunkTiles: 4,
    tileRange: { iMin: 0, iMax: -1, jMin: 0, jMax: -1 },
    chunks: [],
    waterLevel: -2.6,
    curbHeight: 0.15,
    spawn: { lat: 59.93903, lon: 30.31577, yaw: 0 },
    timezoneOffsetHours: 3,
    style: {},
    landmarks: [],
    sim: {},
  };
}

/**
 * Fetch `cities.json`: the cities available on this host. Missing or broken file gives an empty list.
 * @param {string} baseUrl absolute URL of the `data/` directory, with a trailing slash
 * @returns {Promise<Array<{id: string, name: {ru: string, en: string}}>>}
 */
export async function loadCityList(baseUrl) {
  try {
    const data = await fetchJson(`${baseUrl}cities.json`);
    if (Array.isArray(data)) return data.filter((c) => c && typeof c.id === 'string');
  } catch {
    // cities.json is optional: a single-city host works without it.
  }
  return [];
}

/**
 * Load the manifest of one city.
 *
 * The city id is, in order: `opts.id` (URL parameter `city`), the first entry of `cities.json`, `'spb'`.
 * `cities.json` is only fetched when neither an id nor `opts.list` (its content) is given.
 * When the manifest cannot be loaded the returned city is an empty stand-in with `city.error` set; the caller
 * decides how loudly to report it.
 * @param {Object} opts
 * @param {string} opts.baseUrl absolute URL of the `data/` directory, with a trailing slash
 * @param {string} [opts.id]
 * @returns {Promise<City>}
 */
export async function loadCity(opts) {
  const baseUrl = opts.baseUrl;
  const list = opts.list || (opts.id ? [] : await loadCityList(baseUrl));
  const id = opts.id || (list[0] && list[0].id) || 'spb';
  if (!/^[\w-]+$/.test(id)) {
    return new City(standInManifest('unknown'), { baseUrl, list, error: new Error(`invalid city id "${id}"`) });
  }
  try {
    const manifest = await fetchJson(`${baseUrl}${id}/manifest.json`);
    if (!manifest || typeof manifest !== 'object' || !manifest.origin) throw new Error('manifest has no origin');
    if (manifest.format !== undefined && manifest.format !== 1) {
      console.warn(`[city] manifest format ${manifest.format}, this runtime understands format 1`);
    }
    return new City(manifest, { baseUrl, list, id });
  } catch (err) {
    return new City(standInManifest(id), { baseUrl, list, id, error: err instanceof Error ? err : new Error(String(err)) });
  }
}
