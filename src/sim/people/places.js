/**
 * Places that people come from, go to and stop at, read from the near tiles (docs/data-format.md): benches,
 * public-transport stops, metro entrances, building entrances (doors and shop doors), passage mouths (the arches
 * into the yards), shop windows, memorials and fountains, and park areas. The crowd asks for them by position.
 *
 * ```js
 * const places = new Places(ctx);
 * const off = places.attach();                 // listens to tile:loaded / tile:unloaded
 * places.nearest(PLACE.DOOR, x, z, 30, hit);   // hit.x hit.z hit.nx hit.nz hit.d hit.yaw hit.n (name or '')
 * places.forEach(PLACE.BENCH, x, z, r, fn);    // fn(x, z, yaw, tileKey, index) for every bench within r
 * places.inPark(x, z)                          // inside a park, garden or square overlay of a loaded tile
 * ```
 * Coordinates are world metres. Doors and arches carry the outward normal of the wall (`nx`, `nz`).
 */

/** Kinds of places. */
export const PLACE = Object.freeze({
  BENCH: 0, // x z yaw(compass deg the sitter faces)
  STOP: 1, // x z d(bearing of the passing traffic)
  SUBWAY: 2, // x z
  DOOR: 3, // x z nx nz (entrances of buildings)
  SHOPDOOR: 4, // x z nx nz
  ARCH: 5, // x z nx nz (passage mouths)
  SHOP: 6, // x z (shop windows: the POI inside the building)
  SIGHT: 7, // x z (memorials, statues, fountains)
  CAFE: 8, // x z a (0 cafe, 1 restaurant, 2 fast food), named: the POI inside the building
  BAR: 9, // x z a (0 bar, 1 pub, 2 nightclub), named
  BUSK: 10, // x z (mapped busking spots)
});
const KINDS = 11;
const CAFE_KINDS = { 'amenity:cafe': 0, 'amenity:restaurant': 1, 'amenity:fast_food': 2 };
const BAR_KINDS = { 'amenity:bar': 0, 'amenity:pub': 1, 'amenity:nightclub': 2 };
const STRIDE = 4;

const T = 250;
/** Length of (a, b). Math.hypot is not inlined by V8 and boxes its result: an allocation per call in a hot loop. */
const hyp = (a, b) => Math.sqrt(a * a + b * b);
const PARK_KINDS = new Set(['park', 'garden', 'grass', 'pedestrian', 'square', 'playground']);
const DOOR_TYPES = new Set(['main', 'staircase', 'home', 'yes', 'secondary', 'office']);

/** @returns {{x: number, z: number, nx: number, nz: number, a: number, d: number, n: string, key: string, i: number}} */
export function createPlaceHit() {
  return { x: 0, z: 0, nx: 0, nz: 0, a: 0, d: Infinity, n: '', key: '', i: -1 };
}

/** The places of one tile. */
class TilePlaces {
  constructor(key, i, j) {
    this.key = key;
    this.i = i;
    this.j = j;
    /** @type {Float32Array[]} per kind, STRIDE floats per item */
    this.items = [];
    /** @type {Array<string[]>} names per kind (stops and metro) */
    this.names = [];
    /** Park polygons: { minX, minZ, maxX, maxZ, rings: Float32Array[] } (world x, z pairs). */
    this.parks = [];
    /** Bench seats taken (bit per seat, 3 seats). */
    this.taken = null;
    /** Ground one does not walk on (`indexBlockers`). */
    this.blockers = null;
    /** Keys of the tiles its buildings reach into. */
    this.spillTo = null;
  }
}

/** Point in polygon (even-odd over all rings), world coordinates. */
function inRings(rings, x, z) {
  let inside = false;
  for (const r of rings) {
    const n = r.length >> 1;
    for (let a = 0, b = n - 1; a < n; b = a++) {
      const ax = r[a * 2];
      const az = r[a * 2 + 1];
      const bx = r[b * 2];
      const bz = r[b * 2 + 1];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
  }
  return inside;
}

/**
 * Read the places of a decoded tile.
 * @param {Object} data decoded tile @param {number} i @param {number} j
 * @returns {{items: Float32Array[], names: string[][], parks: Object[]}}
 */
export function readTilePlaces(data, i, j) {
  const ox = i * T;
  const oz = -j * T;
  const lists = [];
  const names = [];
  for (let k = 0; k < KINDS; k++) {
    lists.push([]);
    names.push([]);
  }
  const add = (kind, x, z, a, b, name) => {
    lists[kind].push(x, z, a, b);
    if (name !== undefined) names[kind].push(name);
  };
  const W = (qx) => ox + qx / 100;
  const Z = (qy) => oz - qy / 100;
  for (const p of data.props || []) {
    if (!p || typeof p.x !== 'number') continue;
    const x = W(p.x);
    const z = Z(p.y);
    switch (p.k) {
      case 'bench':
        add(PLACE.BENCH, x, z, typeof p.d === 'number' ? p.d : -1, 0);
        break;
      case 'stop':
        add(PLACE.STOP, x, z, typeof p.d === 'number' ? p.d : -1, p.sh ? 1 : 0, p.n || '');
        break;
      case 'subway':
        add(PLACE.SUBWAY, x, z, 0, 0, p.n || '');
        break;
      case 'memorial':
      case 'fountain':
      case 'artwork':
        if (p.k !== 'memorial' || p.t !== 'plaque') add(PLACE.SIGHT, x, z, 0, 0);
        break;
      default:
    }
  }
  for (const poi of data.pois || []) {
    if (!poi || typeof poi.k !== 'string') continue;
    if (poi.k.startsWith('shop:') || poi.k === 'amenity:cafe' || poi.k === 'amenity:pharmacy') add(PLACE.SHOP, W(poi.x), Z(poi.y), 0, 0);
    if (CAFE_KINDS[poi.k] !== undefined) add(PLACE.CAFE, W(poi.x), Z(poi.y), CAFE_KINDS[poi.k], 0, typeof poi.n === 'string' ? poi.n : '');
    else if (BAR_KINDS[poi.k] !== undefined) add(PLACE.BAR, W(poi.x), Z(poi.y), BAR_KINDS[poi.k], 0, typeof poi.n === 'string' ? poi.n : '');
    else if (poi.k === 'amenity:busking_spot') add(PLACE.BUSK, W(poi.x), Z(poi.y), 0, 0);
  }
  for (const b of data.buildings || []) {
    if (!b || !b.p || !b.p[0]) continue;
    const ring = b.p[0];
    const n = ring.length >> 1;
    if (n < 3) continue;
    if (b.en) {
      for (const en of b.en) {
        const qx = en[0];
        const qy = en[1];
        const type = en[2];
        const shop = type === 'shop';
        if (!shop && !DOOR_TYPES.has(type)) continue;
        // the outward normal of the nearest outline edge (outer ring counter-clockwise in e, n)
        let best = Infinity;
        let nx = 0;
        let ny = 0;
        for (let a = 0; a < n; a++) {
          const b2 = (a + 1) % n;
          const ax = ring[a * 2];
          const ay = ring[a * 2 + 1];
          const dx = ring[b2 * 2] - ax;
          const dy = ring[b2 * 2 + 1] - ay;
          const l2 = dx * dx + dy * dy;
          if (!(l2 > 0)) continue;
          let t = ((qx - ax) * dx + (qy - ay) * dy) / l2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const d = hyp(ax + dx * t - qx, ay + dy * t - qy);
          if (d < best) {
            best = d;
            const l = Math.sqrt(l2);
            nx = dy / l;
            ny = -dx / l;
          }
        }
        // world: x = e, z = -n
        add(shop ? PLACE.SHOPDOOR : PLACE.DOOR, W(qx), Z(qy), nx, -ny);
      }
    }
    if (b.ao) {
      for (const m of b.ao) {
        const r = b.p[m[0]];
        if (!r) continue;
        const rn = r.length >> 1;
        const a = m[1];
        const b2 = (a + 1) % rn;
        const ax = r[a * 2];
        const ay = r[a * 2 + 1];
        const dx = r[b2 * 2] - ax;
        const dy = r[b2 * 2 + 1] - ay;
        const l = hyp(dx, dy);
        if (!(l > 0)) continue;
        const c = (m[2] + m[3]) * 0.5;
        const qx = ax + (dx / l) * c;
        const qy = ay + (dy / l) * c;
        // outer ring CCW: outward = right of the edge; a hole is clockwise, its "outward" points into the yard
        add(PLACE.ARCH, W(qx), Z(qy), dy / l, dx / l);
      }
    }
  }
  const parks = [];
  for (const a of data.areas || []) {
    if (!a || !PARK_KINDS.has(a.k) || !a.p) continue;
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    const rings = a.p.map((r) => {
      const out = new Float32Array(r.length);
      for (let q = 0; q < r.length; q += 2) {
        const x = W(r[q]);
        const z = Z(r[q + 1]);
        out[q] = x;
        out[q + 1] = z;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      return out;
    });
    parks.push({ k: a.k, minX, minZ, maxX, maxZ, rings });
  }
  return { items: lists.map((l) => new Float32Array(l)), names, parks };
}

/** What a person does not walk on: `blockedAt` answers one of these. */
export const BLOCK = Object.freeze({ UNKNOWN: -1, FREE: 0, BUILDING: 1, ROADWAY: 2, WATER: 3, LAWN: 4, PASSAGE: 5 });
/** Area kinds one keeps off (lawns, beds, pitches, fenced land). */
const LAWN_KINDS = new Set(['grass', 'flowerbed', 'scrub', 'forest', 'pitch', 'playground', 'sand', 'construction', 'railway', 'cemetery', 'industrial']);
const BCELLS = 10; // blocker grid of a tile: 10 x 10 cells of 25 m
const BCELL = (T * 100) / BCELLS; // in centimetres
/** The barriers of the tile data that stand in a person's way (docs/data-format.md, Barrier). */
const WALL_KINDS = new Set(['wall', 'retaining_wall', 'fence', 'hedge', 'city_wall']);
/** How far from a wall `wallNear` may be asked, centimetres. */
const WALL_REACH = 120;

/**
 * Index the ground a person cannot walk on (building outlines, the roadway, water, lawns) of a decoded tile.
 * Keeps references to the tile's own polygon arrays (tile centimetres), no copies.
 * @param {Object} data decoded tile
 * @returns {{polys: Array<{p: number[][], kind: number, x0: number, y0: number, x1: number, y1: number}>, cells: Int32Array[]}}
 */
export function indexBlockers(data) {
  const polys = [];
  const add = (p, kind) => {
    if (!p || !p[0] || p[0].length < 6) return;
    const r = p[0];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let q = 0; q < r.length; q += 2) {
      if (r[q] < x0) x0 = r[q];
      if (r[q] > x1) x1 = r[q];
      if (r[q + 1] < y0) y0 = r[q + 1];
      if (r[q + 1] > y1) y1 = r[q + 1];
    }
    polys.push({ p, kind, x0, y0, x1, y1 });
  };
  // a building with a passage through it (`hp`): its outline holds the passage, where people do walk
  for (const b of data.buildings || []) if (b && !(b.mh > 1.5)) add(b.p, b.hp ? BLOCK.PASSAGE : BLOCK.BUILDING);
  for (const r of data.roads || []) if (r) add(r.p, BLOCK.ROADWAY);
  for (const w of data.water || []) if (w) add(w.p, BLOCK.WATER);
  for (const a of data.areas || []) if (a && LAWN_KINDS.has(a.k)) add(a.p, BLOCK.LAWN);
  const lists = [];
  for (let c = 0; c < BCELLS * BCELLS; c++) lists.push([]);
  const cl = (v) => Math.max(0, Math.min(BCELLS - 1, Math.floor(v / BCELL)));
  // buildings are not clipped (docs/data-format.md): those reaching into the next tiles are listed for them
  const spill = [];
  const TC = T * 100;
  polys.forEach((P, k) => {
    for (let b = cl(P.y0); b <= cl(P.y1); b++) for (let a = cl(P.x0); a <= cl(P.x1); a++) lists[b * BCELLS + a].push(k);
    if ((P.kind === BLOCK.BUILDING || P.kind === BLOCK.PASSAGE) && (P.x0 < 0 || P.y0 < 0 || P.x1 > TC || P.y1 > TC)) spill.push(k);
  });
  // walls, fences and hedges a person does not stand in (not the parapets of the water: people lean on those)
  const segs = [];
  const wlists = [];
  for (let c = 0; c < BCELLS * BCELLS; c++) wlists.push([]);
  for (const b of data.barriers || []) {
    if (!b || !b.pl || !WALL_KINDS.has(b.k) || b.wt || b.mh > 1.5) continue;
    const pl = b.pl;
    for (let q = 0; q + 3 < pl.length; q += 2) {
      const k = segs.length / 4;
      segs.push(pl[q], pl[q + 1], pl[q + 2], pl[q + 3]);
      const a0 = cl(Math.min(pl[q], pl[q + 2]) - WALL_REACH);
      const a1 = cl(Math.max(pl[q], pl[q + 2]) + WALL_REACH);
      const b0 = cl(Math.min(pl[q + 1], pl[q + 3]) - WALL_REACH);
      const b1 = cl(Math.max(pl[q + 1], pl[q + 3]) + WALL_REACH);
      for (let bb = b0; bb <= b1; bb++) for (let aa = a0; aa <= a1; aa++) wlists[bb * BCELLS + aa].push(k);
    }
  }
  return { polys, cells: lists.map((l) => Int32Array.from(l)), spill, walls: Float32Array.from(segs), wallCells: wlists.map((l) => Int32Array.from(l)) };
}

/** Numeric key of a tile (no strings in the hot paths). */
const tileKey = (i, j) => (i + 32768) * 65536 + (j + 32768);

/** Even-odd point in polygon over all rings of a tile polygon (centimetres). */
function inPolygon(p, qx, qy) {
  let inside = false;
  for (const r of p) {
    const n = r.length >> 1;
    for (let a = 0, b = n - 1; a < n; b = a++) {
      const ay = r[a * 2 + 1];
      const by = r[b * 2 + 1];
      if (ay > qy !== by > qy) {
        const ax = r[a * 2];
        if (qx < ((r[b * 2] - ax) * (qy - ay)) / (by - ay) + ax) inside = !inside;
      }
    }
  }
  return inside;
}

export class Places {
  /** @param {Object} ctx engine context (`events`, `world.tiles`, `city`) */
  constructor(ctx) {
    this.ctx = ctx;
    /** @type {Map<number, TilePlaces>} by `tileKey(i, j)` */
    this.tiles = new Map();
    /** Buildings of other tiles that reach into a tile: tileKey -> [{ t: TilePlaces, P }]. */
    this.spill = new Map();
    /** Increases whenever tiles come or go (the crowd re-reads what it caches). */
    this.version = 0;
    /** Things put up for a season (`setBlocks`): id -> rects, and the same by tile for the lookup. */
    this.blocks = new Map();
    this._blockTiles = new Map();
    /** City landmarks: `{ id, name, x, z }`. */
    this.landmarks = ((ctx.city && ctx.city.landmarks) || []).map((l) => ({ id: l.id, name: l.name, x: l.x, z: l.z }));
  }

  /**
   * Things people walk round that are not in the map: the stalls of the New Year fair. `blockedAt` answers BUILDING
   * for them.
   * @param {string} id @param {Float32Array|null} rects 6 floats each: centre x, z, unit vector of the long side (x, z),
   *   half length, half width (null takes them away)
   */
  setBlocks(id, rects) {
    if (rects && rects.length) this.blocks.set(id, rects);
    else if (!this.blocks.delete(id)) return;
    this._blockTiles.clear();
    for (const R of this.blocks.values()) {
      for (let o = 0; o + 5 < R.length; o += 6) {
        const r = Math.hypot(R[o + 4], R[o + 5]);
        for (let j = Math.floor((-R[o + 1] - r) / T); j <= Math.floor((-R[o + 1] + r) / T); j++) {
          for (let i = Math.floor((R[o] - r) / T); i <= Math.floor((R[o] + r) / T); i++) {
            const key = tileKey(i, j);
            let list = this._blockTiles.get(key);
            if (!list) this._blockTiles.set(key, (list = []));
            list.push(R[o], R[o + 1], R[o + 2], R[o + 3], R[o + 4], R[o + 5]);
          }
        }
      }
    }
    this.version++;
  }

  /** Listen to the tiles; returns the function that stops listening. */
  attach() {
    const ctx = this.ctx;
    const offs = [];
    if (ctx.events) {
      offs.push(
        ctx.events.on('tile:loaded', (e) => {
          if (e.lod === 'near') this.addTile(e.key, e.i, e.j, e.tile ? e.tile.data : e.data);
        }),
      );
      offs.push(
        ctx.events.on('tile:unloaded', (e) => {
          if (e.lod === 'near' && e.nextLod !== 'near') this.removeTile(e.key);
        }),
      );
    }
    const tiles = ctx.world && ctx.world.tiles;
    if (tiles && typeof tiles.forEach === 'function') {
      tiles.forEach((t) => {
        if (t.lod === 'near') this.addTile(t.key, t.i, t.j, t.data);
      });
    }
    return () => {
      for (const f of offs) if (typeof f === 'function') f();
    };
  }

  /** Read a tile (also for tests). */
  addTile(key, i, j, data) {
    if (!data) return;
    let r;
    try {
      r = readTilePlaces(data, i, j);
    } catch (err) {
      console.warn('[pedestrians] places of tile', key, 'not read:', err && err.message);
      return;
    }
    const t = new TilePlaces(key, i, j);
    t.items = r.items;
    t.names = r.names;
    t.parks = r.parks;
    t.taken = new Uint8Array(r.items[PLACE.BENCH].length / STRIDE);
    try {
      t.blockers = indexBlockers(data);
    } catch (err) {
      t.blockers = null;
    }
    const old = this.tiles.get(tileKey(i, j));
    if (old) this._unspill(old);
    this.tiles.set(tileKey(i, j), t);
    if (t.blockers) this._spill(t);
    this.version++;
  }

  removeTile(key) {
    for (const [k, t] of this.tiles) {
      if (t.key === key) {
        this.tiles.delete(k);
        this._unspill(t);
        this.version++;
        return;
      }
    }
  }

  /** List the buildings of a tile that reach into its neighbours with those neighbours. */
  _spill(t) {
    const B = t.blockers;
    t.spillTo = [];
    for (const k of B.spill || []) {
      const P = B.polys[k];
      const i0 = t.i + Math.floor(P.x0 / (T * 100));
      const i1 = t.i + Math.floor(P.x1 / (T * 100));
      const j0 = t.j + Math.floor(P.y0 / (T * 100));
      const j1 = t.j + Math.floor(P.y1 / (T * 100));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          if (i === t.i && j === t.j) continue;
          const key = tileKey(i, j);
          let list = this.spill.get(key);
          if (!list) this.spill.set(key, (list = []));
          list.push({ t, P });
          if (!t.spillTo.includes(key)) t.spillTo.push(key);
        }
      }
    }
  }

  _unspill(t) {
    for (const key of t.spillTo || []) {
      const list = this.spill.get(key);
      if (!list) continue;
      const kept = list.filter((s) => s.t !== t);
      if (kept.length) this.spill.set(key, kept);
      else this.spill.delete(key);
    }
    t.spillTo = null;
  }

  /** Is the tile under a point read? */
  hasTile(x, z) {
    return this.tiles.has(tileKey(Math.floor(x / T), Math.floor(-z / T)));
  }

  _tile(i, j) {
    return this.tiles.get(tileKey(i, j));
  }

  /**
   * What lies under a point: BLOCK.FREE (pavement, path, square), BUILDING, PASSAGE (a building with a passage
   * through it), ROADWAY, WATER, LAWN, or UNKNOWN
   * when its tile is not read.
   * @param {number} x @param {number} z world
   * @returns {number}
   */
  blockedAt(x, z) {
    const i = Math.floor(x / T);
    const j = Math.floor(-z / T);
    const key = tileKey(i, j);
    const t = this.tiles.get(key);
    if (!t || !t.blockers) return BLOCK.UNKNOWN;
    const put = this._blockTiles.get(key);
    if (put) {
      for (let k = 0; k < put.length; k += 6) {
        const dx = x - put[k];
        const dz = z - put[k + 1];
        if (Math.abs(dx * put[k + 2] + dz * put[k + 3]) < put[k + 4] && Math.abs(dz * put[k + 2] - dx * put[k + 3]) < put[k + 5]) return BLOCK.BUILDING;
      }
    }
    // first the buildings of the neighbours that reach in here (footprints are not clipped)
    const sp = this.spill.get(key);
    if (sp) {
      for (let k = 0; k < sp.length; k++) {
        const o = sp[k];
        const P = o.P;
        const sx = (x - o.t.i * T) * 100;
        const sy = (-z - o.t.j * T) * 100;
        if (sx < P.x0 || sx > P.x1 || sy < P.y0 || sy > P.y1) continue;
        if (inPolygon(P.p, sx, sy)) return P.kind;
      }
    }
    const qx = (x - i * T) * 100;
    const qy = (-z - j * T) * 100;
    const B = t.blockers;
    const a = Math.max(0, Math.min(BCELLS - 1, Math.floor(qx / BCELL)));
    const b = Math.max(0, Math.min(BCELLS - 1, Math.floor(qy / BCELL)));
    const list = B.cells[b * BCELLS + a];
    for (let k = 0; k < list.length; k++) {
      const P = B.polys[list[k]];
      if (qx < P.x0 || qx > P.x1 || qy < P.y0 || qy > P.y1) continue;
      if (inPolygon(P.p, qx, qy)) return P.kind;
    }
    return BLOCK.FREE;
  }

  /**
   * Is a wall, a fence or a hedge of the tile data within `r` metres of a point (r up to 1.2)? The parapets of
   * the embankments (`wt`) do not count. Walls of the next tile are not seen from across the tile border.
   * @param {number} x @param {number} z world @param {number} r metres
   * @returns {boolean}
   */
  wallNear(x, z, r) {
    const i = Math.floor(x / T);
    const j = Math.floor(-z / T);
    const t = this.tiles.get(tileKey(i, j));
    if (!t || !t.blockers || !t.blockers.walls) return false;
    const B = t.blockers;
    const qx = (x - i * T) * 100;
    const qy = (-z - j * T) * 100;
    const a = Math.max(0, Math.min(BCELLS - 1, Math.floor(qx / BCELL)));
    const b = Math.max(0, Math.min(BCELLS - 1, Math.floor(qy / BCELL)));
    const list = B.wallCells[b * BCELLS + a];
    const W = B.walls;
    const r2 = r * r * 1e4;
    for (let k = 0; k < list.length; k++) {
      const q = list[k] * 4;
      const ex = W[q + 2] - W[q];
      const ey = W[q + 3] - W[q + 1];
      const l2 = ex * ex + ey * ey;
      let u = l2 > 0 ? ((qx - W[q]) * ex + (qy - W[q + 1]) * ey) / l2 : 0;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const dx = qx - W[q] - ex * u;
      const dy = qy - W[q + 1] - ey * u;
      if (dx * dx + dy * dy < r2) return true;
    }
    return false;
  }

  /**
   * Call `fn(x, z, a, b, tile, index)` for every place of a kind within `r` of a point.
   * @returns {number} how many were visited
   */
  forEach(kind, x, z, r, fn) {
    const i0 = Math.floor((x - r) / T);
    const i1 = Math.floor((x + r) / T);
    const j0 = Math.floor((-z - r) / T);
    const j1 = Math.floor((-z + r) / T);
    const r2 = r * r;
    let n = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const t = this._tile(i, j);
        if (!t) continue;
        const a = t.items[kind];
        for (let q = 0, k = 0; q < a.length; q += STRIDE, k++) {
          const dx = a[q] - x;
          const dz = a[q + 1] - z;
          if (dx * dx + dz * dz > r2) continue;
          n++;
          if (fn(a[q], a[q + 1], a[q + 2], a[q + 3], t, k) === false) return n;
        }
      }
    }
    return n;
  }

  /**
   * The nearest place of a kind.
   * @param {number} kind @param {number} x @param {number} z @param {number} r
   * @param {ReturnType<typeof createPlaceHit>} out
   * @returns {boolean} found
   */
  nearest(kind, x, z, r, out) {
    out.d = Infinity;
    out.i = -1;
    const i0 = Math.floor((x - r) / T);
    const i1 = Math.floor((x + r) / T);
    const j0 = Math.floor((-z - r) / T);
    const j1 = Math.floor((-z + r) / T);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const t = this._tile(i, j);
        if (!t) continue;
        const a = t.items[kind];
        for (let q = 0, k = 0; q < a.length; q += STRIDE, k++) {
          const d = hyp(a[q] - x, a[q + 1] - z);
          if (d < r && d < out.d) {
            out.d = d;
            out.x = a[q];
            out.z = a[q + 1];
            out.nx = a[q + 2];
            out.nz = a[q + 3];
            out.a = a[q + 2];
            out.key = t.key;
            out.i = k;
            out.n = t.names[kind][k] || '';
          }
        }
      }
    }
    return out.i >= 0;
  }

  /** Inside a park, garden, lawn or pedestrian area of a loaded tile? */
  inPark(x, z) {
    const t = this._tile(Math.floor(x / T), Math.floor(-z / T));
    if (!t) return false;
    for (const p of t.parks) {
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      if (p.k === 'pedestrian') continue;
      if (inRings(p.rings, x, z)) return true;
    }
    return false;
  }

  /**
   * Green underfoot: inside a park, garden or lawn and not on a paved (pedestrian) area laid over it. Things
   * that stand on pavement (stalls, cafe tables, queues) keep off it.
   */
  onGreen(x, z) {
    const t = this._tile(Math.floor(x / T), Math.floor(-z / T));
    if (!t) return false;
    let green = false;
    for (const p of t.parks) {
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      if (!inRings(p.rings, x, z)) continue;
      if (p.k === 'pedestrian' || p.k === 'square') return false;
      green = true;
    }
    return green;
  }

  /** The nearest landmark of the city within `r` (or null). */
  landmarkNear(x, z, r) {
    let best = null;
    let bd = r;
    for (const l of this.landmarks) {
      const d = hyp(l.x - x, l.z - z);
      if (d < bd) {
        bd = d;
        best = l;
      }
    }
    return best;
  }

  /** Seats of benches (3 per bench): take one; returns the seat index or -1. */
  takeSeat(tile, bench, seat) {
    const m = 1 << seat;
    if (tile.taken[bench] & m) return -1;
    tile.taken[bench] |= m;
    return seat;
  }

  freeSeat(tileKeyOrTile, bench, seat) {
    const t = typeof tileKeyOrTile === 'object' ? tileKeyOrTile : null;
    if (t && t.taken && bench < t.taken.length) t.taken[bench] &= ~(1 << seat);
  }

  /** Counts per kind over the loaded tiles (for the debug overlay and the tests). */
  counts() {
    const c = new Array(KINDS).fill(0);
    for (const t of this.tiles.values()) for (let k = 0; k < KINDS; k++) c[k] += t.items[k].length / STRIDE;
    return { tiles: this.tiles.size, bench: c[0], stop: c[1], subway: c[2], door: c[3], shopdoor: c[4], arch: c[5], shop: c[6], sight: c[7] };
  }

  dispose() {
    this.tiles.clear();
    this.spill.clear();
  }
}
