/**
 * What the interface knows about the world around the player (`ctx.ui.info`):
 *
 * - the places of the city: the landmarks of the manifest merged with the card texts of
 *   `data/<city>/landmarks-info.json` (which also brings places that are not in the manifest);
 * - a small index of the tiles around the player, made from the decoded tile data (`tile.data`): named street
 *   centre lines, named water, building outlines with what the data says about them;
 * - queries on that index: the street under a point, the building a ray looks at, the place worth a hint.
 *
 * No three.js here: positions are plain numbers in world space (x east, z south), so the tests can feed it
 * hand-made tiles through `indexTileData`.
 */
import { distSqToSegment, pointInRing } from '../core/geo.js';
import { fmtDist, NBSP, placeGroup } from './text.js';

/**
 * @typedef {Object} Place a landmark of the city, with its card text when there is one
 * @property {string} id
 * @property {string} name full name (of the card when there is one)
 * @property {string} label short name for map labels (the manifest's name when there is one)
 * @property {number} x world x @property {number} z world z
 * @property {number} lat @property {number} lon
 * @property {boolean} inCity true when the manifest lists it (`ctx.player.teleportToLandmark(id)` works)
 * @property {boolean} [far] outside the baked city: shown only because a hand-built model draws it (a skyline far
 *   off, like Лахта-центр). Hinted from as far as it can be seen, travelled to from the nearest edge of the city.
 * @property {number} [mapX] @property {number} [mapZ] where the map draws a far place: on the edge of the city,
 *   in its direction (its `label` then says how much farther it is)
 * @property {number} [height] metres, of a far place (its model's height): how far off it is still recognised
 * @property {number[]} [osm] OSM ids of the buildings of the place (card field `osm`): they link to it whatever
 *   their name or the position of the place point
 * @property {string} group key of `PLACE_GROUPS`
 * @property {number} order position in the list of the source (famous first)
 */

/**
 * @typedef {Object} BuildingInfo indexed building
 * @property {number} id OSM id
 * @property {string} [n] name @property {string} [ad] address @property {number} [yr] year
 * @property {string} [ar] style class @property {string} k building kind
 * @property {string} [arc] architect(s), «И. О. Фамилия; …» (docs/data-format.md Building `arc`)
 * @property {number} [ys] source code of `yr` @property {number} [as] source code of `ar`
 *   (docs/data-format.md "Fact sources"; missing = unknown)
 * @property {number} h top of the roof, metres @property {number} mh bottom of the volume
 * @property {number} [lv] storeys @property {number} [nw] 1 for a solid without storeys
 * @property {string|null} landmark id of the place this building belongs to
 * @property {Float32Array} ring outer ring, world `x, z` pairs
 * @property {number} minX @property {number} maxX @property {number} minZ @property {number} maxZ
 */

/** Carriageways that take the name of the bridge they run over when they have none of their own. */
const BRIDGE_ROADS = /^(?:motorway|trunk|primary|secondary|tertiary|unclassified|residential)$/;

const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"()]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Index one decoded tile (docs/data-format.md `Tile`).
 *
 * Which place a building belongs to (its `landmark`), the first rule that applies:
 * 1. its id is in a place's `osm` list (card field `osm`: twins and wings that carry another name);
 * 2. the point of a place lies inside its outline (the first such place in the list);
 * 3. its name is the name or the label of a place.
 * The point beats the name, so that the Trinity Cathedral of the Lavra is not taken for the Trinity Cathedral
 * of the Izmailovsky regiment (both «Троицкий собор»).
 * @param {Object} data decoded tile
 * @param {number} ox world x of the tile's south-west corner @param {number} oz world z of that corner
 * @param {Place[]} [places] to mark the buildings that are landmarks
 * @returns {{buildings: BuildingInfo[], ways: Object[], water: Object[]}}
 */
export function indexTileData(data, ox, oz, places = []) {
  let byOsm = null;
  for (const p of places) {
    if (!Array.isArray(p.osm)) continue;
    for (const id of p.osm) if (!(byOsm || (byOsm = new Map())).has(id)) byOsm.set(id, p.id);
  }
  const toWorld = (flat) => {
    const out = new Float32Array(flat.length);
    for (let k = 0; k < flat.length; k += 2) {
      out[k] = ox + flat[k] / 100;
      out[k + 1] = oz - flat[k + 1] / 100;
    }
    return out;
  };
  const bounds = (pts, o) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < pts.length; k += 2) {
      if (pts[k] < minX) minX = pts[k];
      if (pts[k] > maxX) maxX = pts[k];
      if (pts[k + 1] < minZ) minZ = pts[k + 1];
      if (pts[k + 1] > maxZ) maxZ = pts[k + 1];
    }
    o.minX = minX;
    o.maxX = maxX;
    o.minZ = minZ;
    o.maxZ = maxZ;
    return o;
  };

  const buildings = [];
  for (const b of data.buildings || []) {
    if (!b.p || !b.p[0] || b.p[0].length < 6) continue;
    const ring = toWorld(b.p[0]);
    /** @type {BuildingInfo} */
    const info = bounds(ring, {
      id: b.id,
      n: b.n,
      ad: b.ad,
      yr: b.yr,
      ar: b.ar,
      ys: b.ys,
      as: b.as,
      k: b.k,
      h: b.h || 0,
      mh: b.mh || 0,
      lv: b.lv,
      nw: b.nw,
      wd: b.wd,
      arc: b.arc,
      landmark: null,
      ring,
    });
    info.landmark = (byOsm && byOsm.get(b.id)) || null;
    if (!info.landmark) {
      for (const p of places) {
        if (p.far) continue;
        if (p.x >= info.minX && p.x <= info.maxX && p.z >= info.minZ && p.z <= info.maxZ && pointInRing(p.x, p.z, info.ring)) {
          info.landmark = p.id;
          break;
        }
      }
    }
    const bn = !info.landmark && norm(b.n);
    if (bn) {
      for (const p of places) {
        if (!p.far && (bn === norm(p.name) || bn === norm(p.label))) {
          info.landmark = p.id;
          break;
        }
      }
    }
    buildings.push(info);
  }

  const ways = [];
  const bridgeName = new Map((data.bridges || []).filter((b) => b.n).map((b) => [b.id, b.n]));
  for (const w of data.ways || []) {
    // the map often names the bridge only and not the road on it: whoever stands there stands on the bridge, not on the river
    const name = w.n || (w.br !== undefined && BRIDGE_ROADS.test(w.k) && bridgeName.get(w.br));
    if (!name || !w.pl || w.pl.length < 4) continue;
    const pts = toWorld(w.pl);
    ways.push(bounds(pts, { name, k: w.k, w: w.w || 4, pts }));
  }

  const water = [];
  for (const w of data.water || []) {
    if (!w.n || !w.p || !w.p[0]) continue;
    const ring = toWorld(w.p[0]);
    water.push(bounds(ring, { name: w.n, k: w.k, ring, holes: w.p.slice(1).map(toWorld) }));
  }
  return { buildings, ways, water };
}

/**
 * The building a ray hits first, among indexed buildings. Walls are the outline extruded from `mh` to `h`;
 * the top is the outline at `h` (roof slopes are ignored, courtyards count as the building).
 * @param {Iterable<{buildings: BuildingInfo[]}>} tiles indexed tiles to search
 * @param {number} ox @param {number} oy @param {number} oz ray origin, world
 * @param {number} dx @param {number} dy @param {number} dz unit direction
 * @param {number} maxDist metres
 * @returns {{building: BuildingInfo, dist: number}|null}
 */
export function pickBuilding(tiles, ox, oy, oz, dx, dy, dz, maxDist) {
  // The ground ends the ray: nothing behind the pavement the player is looking at.
  let best = maxDist;
  if (dy < -1e-4 && oy > 0) best = Math.min(best, -oy / dy);
  const limit = best;
  let hit = null;
  const ex = ox + dx * limit;
  const ez = oz + dz * limit;
  const rMinX = Math.min(ox, ex);
  const rMaxX = Math.max(ox, ex);
  const rMinZ = Math.min(oz, ez);
  const rMaxZ = Math.max(oz, ez);
  for (const tile of tiles) {
    const list = tile.buildings;
    for (let q = 0; q < list.length; q++) {
      const b = list[q];
      if (b.maxX < rMinX || b.minX > rMaxX || b.maxZ < rMinZ || b.minZ > rMaxZ) continue;
      const ring = b.ring;
      const n = ring.length;
      // walls
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const ax = ring[j];
        const az = ring[j + 1];
        const sx = ring[i] - ax;
        const sz = ring[i + 1] - az;
        const den = dx * sz - dz * sx;
        if (den > -1e-9 && den < 1e-9) continue;
        const t = ((ax - ox) * sz - (az - oz) * sx) / den;
        if (t <= 0.05 || t >= best) continue;
        const u = ((ax - ox) * dz - (az - oz) * dx) / den;
        if (u < 0 || u > 1) continue;
        const y = oy + dy * t;
        if (y < b.mh - 0.3 || y > b.h) continue;
        best = t;
        hit = b;
      }
      // the top, seen from above
      if (dy < -1e-4 && oy > b.h) {
        const t = (b.h - oy) / dy;
        if (t > 0 && t < best && pointInRing(ox + dx * t, oz + dz * t, ring)) {
          best = t;
          hit = b;
        }
      }
    }
  }
  return hit ? { building: hit, dist: best } : null;
}

/** Numeric OSM ids of a card's `osm` field (a number or a list), or undefined. */
function osmList(v) {
  const list = (Array.isArray(v) ? v : [v]).map(Number).filter((x) => Number.isInteger(x) && x !== 0);
  return list.length ? list : undefined;
}

/**
 * Where the segment from the middle of the city to a point outside it crosses the city's edge, `inset` metres
 * inside (at most a quarter of the city's size). @param {{minE: number, maxE: number, minN: number, maxN: number}} b city bounds (planar metres)
 */
export function edgePoint(b, x, z, inset = 0) {
  inset = Math.max(0, Math.min(inset, (b.maxE - b.minE) / 4, (b.maxN - b.minN) / 4));
  const minX = b.minE + inset;
  const maxX = b.maxE - inset;
  const minZ = -(b.maxN - inset);
  const maxZ = -(b.minN + inset);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const dx = x - cx;
  const dz = z - cz;
  let t = 1;
  if (dx > 0) t = Math.min(t, (maxX - cx) / dx);
  if (dx < 0) t = Math.min(t, (minX - cx) / dx);
  if (dz > 0) t = Math.min(t, (maxZ - cz) / dz);
  if (dz < 0) t = Math.min(t, (minZ - cz) / dz);
  return { x: cx + dx * t, z: cz + dz * t };
}

/** An arrow pointing along a world direction (x east, z south) on a north-up map. */
function arrowTo(dx, dz) {
  const k = Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI + 360) / 45) % 8;
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][k];
}

export class WorldInfo {
  /** @param {import('../core/engine.js').Ctx} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    /** @type {Place[]} */
    this.places = [];
    /** @type {Map<string, Place>} */
    this.placeById = new Map();
    /** True once `landmarks-info.json` was merged (or turned out to be missing). */
    this.infoLoaded = false;
    /** Bumped when the list of places changes. */
    this.version = 0;
    /** @type {Map<string, ReturnType<typeof indexTileData>>} tile key -> index */
    this._index = new Map();
    this._near = [];
    this._listeners = [];
    this._setPlaces(null);
    this._off = [
      ctx.events.on('tile:unloaded', (e) => {
        if (!e.nextLod) this._index.delete(e.key);
      }),
    ];
  }

  dispose() {
    for (const off of this._off) off();
    this._off = [];
    this._index.clear();
  }

  /** Call `fn()` when the list of places changes. @returns {() => void} unsubscribe */
  onPlaces(fn) {
    this._listeners.push(fn);
    return () => {
      const k = this._listeners.indexOf(fn);
      if (k >= 0) this._listeners.splice(k, 1);
    };
  }

  /**
   * The model that draws a place outside the city: `{height}`, `false` when there is none, `null` while the
   * landmark system is not there yet (the places are then set again once it is).
   * @param {string} id
   */
  _farModel(id) {
    const lm = this.ctx.world && this.ctx.world.landmarks;
    if (!lm || typeof lm.get !== 'function') return null;
    const m = lm.get(id);
    if (!m) return false;
    const h = Number(m.height || (m.meta && m.meta.height)) || 0;
    return { height: h > 0 ? h : 60 };
  }

  /**
   * Fetch the card texts of the city and merge them into `places`. A city without the file keeps the bare
   * landmarks of its manifest. Never rejects.
   * @returns {Promise<void>}
   */
  async loadInfo() {
    if (this._infoPromise) return this._infoPromise;
    const city = this.ctx.city;
    this._infoPromise = (async () => {
      // A hand-made test city has no card file; do not ask for one (a 404 is noise in the console).
      if (!city.error && !city.manifest.devScene) {
        try {
          const info = await city.fetchJson('landmarks-info.json');
          if (info && typeof info === 'object') this._setPlaces(info);
        } catch (err) {
          console.warn(`[ui] no landmark cards for "${city.id}": ${err && err.message}`);
        }
      }
      this.infoLoaded = true;
    })();
    return this._infoPromise;
  }

  /** @param {Object<string, Object>|null} info content of landmarks-info.json */
  _setPlaces(info) {
    const city = this.ctx.city;
    /** @type {Place[]} */
    const places = [];
    const seen = new Set();
    let order = 0;
    for (const l of city.landmarks) {
      const card = (info && info[l.id]) || null;
      seen.add(l.id);
      const p = {
        id: l.id,
        name: (card && card.name) || l.name || l.id,
        label: l.name || (card && card.name) || l.id,
        x: l.x,
        z: l.z,
        lat: l.lat,
        lon: l.lon,
        inCity: true,
        year: card ? card.year : undefined,
        architect: card ? card.architect : undefined,
        style: card ? card.style : undefined,
        text: card ? card.text : undefined,
        osm: card ? osmList(card.osm) : undefined,
        group: '',
        order: order++,
      };
      p.group = placeGroup({ name: p.name, group: card && card.group });
      places.push(p);
    }
    this._farPending = false;
    if (info) {
      for (const id of Object.keys(info)) {
        const card = info[id];
        if (seen.has(id) || !card || !Number.isFinite(card.lat) || !Number.isFinite(card.lon)) continue;
        const w = city.toWorld(card.lat, card.lon);
        // Beyond the city a place is shown only when a model draws it on the horizon.
        let far = null;
        if (!city.inBounds(w.x, w.z, 500)) {
          far = this._farModel(id);
          if (!far) {
            if (far === null) this._farPending = true;
            continue;
          }
        }
        const p = {
          id,
          name: card.name || id,
          label: card.name || id,
          x: w.x,
          z: w.z,
          lat: card.lat,
          lon: card.lon,
          inCity: false,
          year: card.year,
          architect: card.architect,
          style: card.style,
          text: card.text,
          osm: osmList(card.osm),
          group: '',
          order: order++,
        };
        if (far) {
          p.far = true;
          p.height = far.height;
          const pin = edgePoint(city.bounds, w.x, w.z, 120);
          p.mapX = pin.x;
          p.mapZ = pin.z;
          const d = Math.hypot(w.x - pin.x, w.z - pin.z);
          p.label = `${p.name} ${arrowTo(w.x - pin.x, w.z - pin.z)}${NBSP}${fmtDist(d)}`;
        }
        p.group = placeGroup({ name: p.name, group: card.group });
        places.push(p);
      }
    }
    this._info = info;
    this.places = places;
    this.placeById = new Map(places.map((p) => [p.id, p]));
    this._index.clear(); // buildings carry links to places
    this.version++;
    for (const fn of this._listeners.slice()) {
      try {
        fn();
      } catch (err) {
        console.error('[ui] places listener threw', err);
      }
    }
  }

  /**
   * The pose from which a place is looked at: the curated view of the manifest when there is one, else an
   * aerial view from the south-east (never inside a building).
   * @param {string} id
   * @returns {import('../core/city.js').Pose|null}
   */
  placePose(id) {
    const city = this.ctx.city;
    const p = this.placeById.get(id);
    if (!p) return city.landmarkPose(id);
    if (p.inCity) return city.landmarkPose(id);
    if (p.far) {
      // From the edge of the city, high enough to look over the roofs, the model ahead.
      const pin = edgePoint(city.bounds, p.x, p.z, 400);
      const alt = 120;
      const d = Math.hypot(p.x - pin.x, p.z - pin.z);
      const yaw = (((Math.atan2(p.x - pin.x, -(p.z - pin.z)) * 180) / Math.PI) + 360) % 360;
      const pitch = (Math.atan2(p.height * 0.4 - alt, d) * 180) / Math.PI;
      return { x: pin.x, z: pin.z, alt, yaw, pitch };
    }
    const bearing = (135 * Math.PI) / 180;
    const dist = 170;
    const alt = 70;
    const x = p.x + Math.sin(bearing) * dist;
    const z = p.z - Math.cos(bearing) * dist;
    const yaw = (((Math.atan2(p.x - x, -(p.z - z)) * 180) / Math.PI) + 360) % 360;
    const pitch = (-Math.atan2(alt - 12, dist) * 180) / Math.PI;
    return { x, z, alt, yaw, pitch };
  }

  /* --------------------------------------------------------------------------------------- tile index */

  /**
   * Index tiles around a point, nearest first. Call it regularly with a small `maxNew`: decoding a tile costs
   * a millisecond or two.
   * @param {number} x @param {number} z world point
   * @param {number} radius metres
   * @param {number} [maxNew] how many tiles may be indexed in this call
   * @returns {number} tiles in range that are still waiting
   */
  ensure(x, z, radius, maxNew = 1) {
    const tiles = this.ctx.world.tiles;
    this._near.length = 0;
    if (!tiles || typeof tiles.forEach !== 'function') return 0;
    let todo = null;
    tiles.forEach((tile) => {
      const b = tile.bounds;
      const dx = Math.max(b.minX - x, 0, x - b.maxX);
      const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
      const d = Math.hypot(dx, dz);
      if (d > radius) return;
      const idx = this._index.get(tile.key);
      if (idx) this._near.push(idx);
      else if (tile.bytes !== undefined) (todo || (todo = [])).push({ tile, d });
    });
    if (!todo) return 0;
    todo.sort((a, b) => a.d - b.d);
    let left = todo.length;
    for (let k = 0; k < todo.length && k < maxNew; k++) {
      const tile = todo[k].tile;
      let idx;
      try {
        idx = tile.bytes ? indexTileData(tile.data, tile.origin.x, tile.origin.z, this.places) : { buildings: [], ways: [], water: [] };
      } catch (err) {
        console.warn(`[ui] cannot index tile ${tile.key}: ${err && err.message}`);
        idx = { buildings: [], ways: [], water: [] };
      }
      this._index.set(tile.key, idx);
      this._near.push(idx);
      left--;
    }
    if (this._index.size > 400) {
      // Should not happen (unloaded tiles are dropped); a safety net against a leak.
      for (const key of this._index.keys()) {
        if (!tiles.getByKey || !tiles.getByKey(key)) this._index.delete(key);
      }
    }
    return left;
  }

  /**
   * The named street (or, failing that, the named water) at a world point.
   * @param {number} x @param {number} z
   * @param {Object} [opts]
   * @param {number} [opts.maxDist] how far from the kerb a street still counts, metres (default 40)
   * @param {string} [opts.prefer] name to keep while it is nearly as close as the best one (hysteresis)
   * @returns {{name: string, kind: 'street'|'water', k: string, dist: number}|null}
   */
  streetAt(x, z, opts) {
    const maxDist = (opts && opts.maxDist) || 40;
    const prefer = opts && opts.prefer;
    const T = this.ctx.city.tileSize;
    const ti = Math.floor(x / T);
    const tj = Math.floor(-z / T);
    let best = null;
    let bestD = Infinity;
    let preferD = Infinity;
    let preferWay = null;
    for (let i = ti - 1; i <= ti + 1; i++) {
      for (let j = tj - 1; j <= tj + 1; j++) {
        const idx = this._index.get(`${i}_${j}`);
        if (!idx) continue;
        for (const w of idx.ways) {
          const m = maxDist + w.w;
          if (x < w.minX - m || x > w.maxX + m || z < w.minZ - m || z > w.maxZ + m) continue;
          const pts = w.pts;
          let d2 = Infinity;
          for (let k = 0; k + 3 < pts.length; k += 2) {
            const s = distSqToSegment(x, z, pts[k], pts[k + 1], pts[k + 2], pts[k + 3]);
            if (s < d2) d2 = s;
          }
          // Distance beyond the kerb: standing anywhere on a wide avenue is "on" it.
          const d = Math.max(0, Math.sqrt(d2) - w.w / 2);
          if (d < bestD) {
            bestD = d;
            best = w;
          }
          if (prefer && w.name === prefer && d < preferD) {
            preferD = d;
            preferWay = w;
          }
        }
      }
    }
    if (preferWay && preferD <= bestD + 5) {
      best = preferWay;
      bestD = preferD;
    }
    if (best && bestD <= maxDist) return { name: best.name, kind: 'street', k: best.k, dist: bestD };
    const idx = this._index.get(`${ti}_${tj}`);
    if (idx) {
      for (const w of idx.water) {
        if (x < w.minX || x > w.maxX || z < w.minZ || z > w.maxZ || !pointInRing(x, z, w.ring)) continue;
        if (w.holes.some((hole) => pointInRing(x, z, hole))) continue;
        return { name: w.name, kind: 'water', k: w.k, dist: 0 };
      }
    }
    return null;
  }

  /**
   * The building a ray looks at, among the tiles indexed by the last `ensure` call.
   * @param {{x: number, y: number, z: number}} o ray origin @param {{x: number, y: number, z: number}} d unit direction
   * @param {number} maxDist metres
   * @returns {{building: BuildingInfo, dist: number}|null}
   */
  pick(o, d, maxDist) {
    return pickBuilding(this._near, o.x, o.y, o.z, d.x, d.y, d.z, maxDist);
  }

  /**
   * The place worth a hint: one the player stands next to, or one near the centre of the view.
   * @param {{x: number, y: number, z: number}} eye @param {{x: number, y: number, z: number}} dir unit view direction
   * @param {number} near metres: closer than this always counts
   * @param {number} [far] metres: how far a place in the centre of the view still counts (default 250)
   * @returns {{place: Place, dist: number}|null}
   */
  hintPlace(eye, dir, near, far = 250) {
    if (this._farPending && this._info) {
      const lm = this.ctx.world && this.ctx.world.landmarks;
      if (lm && typeof lm.get === 'function') this._setPlaces(this._info);
    }
    let best = null;
    let bestScore = Infinity;
    let bestDist = 0;
    for (const p of this.places) {
      // A far place is hinted from above the roofs (from the street it is mostly hidden), aimed at the middle of
      // its height and recognised from 30 times its height (at most 15 km).
      if (p.far && eye.y < 20) continue;
      const vx = p.x - eye.x;
      const vy = (p.far ? p.height * 0.5 : 14) - eye.y;
      const vz = p.z - eye.z;
      const d = Math.hypot(vx, vy, vz);
      if (d > (p.far ? Math.min(15000, p.height * 30) : Math.max(far, near))) continue;
      const flat = Math.hypot(vx, vz);
      let score;
      if (flat < near) {
        score = flat * 0.5;
      } else {
        const cos = (vx * dir.x + vy * dir.y + vz * dir.z) / (d || 1);
        if (cos < 0.9848) continue; // more than 10 degrees off the centre
        const off = Math.acos(Math.min(1, cos)) / 0.175; // 0..1 across those 10 degrees
        score = near * 0.5 + d * (0.4 + off);
      }
      if (score < bestScore) {
        bestScore = score;
        best = p;
        bestDist = d;
      }
    }
    return best ? { place: best, dist: bestDist } : null;
  }
}
