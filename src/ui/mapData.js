/**
 * The city plan behind the map panel and the minimap.
 *
 * Sources (docs/data-format.md): `manifest.overview` + `overview.png` (the ground; its water is transparent,
 * so water is painted underneath) and `far.vwz` (building footprints, read in a worker as typed arrays).
 * Both are optional: a city without them still gets a plan with the places and the player on plain land.
 *
 * Map space is world space seen from above: `x` east, `z` south. A view is
 * `{ x, z, scale, w, h, rot }`: world point at the centre, CSS pixels per metre, size in CSS pixels, and the
 * compass angle (radians) that points up (0 = north up).
 *
 * Two ways to draw, chosen by scale:
 * - far out, one picture: a pre-rendered raster of the whole city with the buildings baked in;
 * - close in, the overview picture plus the footprints of the visible tiles as vectors, so edges stay sharp.
 */

const WATER = '#4a6373';
const LAND = '#aba79e';
const BUILDING = ['#e7d6ad', '#d9d3c6', '#c8ced5']; // historic, soviet, modern
const OUTLINE = 'rgba(70, 56, 36, 0.5)';
const BASE_LONG_SIDE = 2048;

/** @typedef {{x: number, z: number, scale: number, w: number, h: number, rot: number}} MapView */

/**
 * World point to CSS pixels of a view.
 * @param {MapView} v @param {number} x @param {number} z @param {{x: number, y: number}} [out]
 */
export function toScreen(v, x, z, out = { x: 0, y: 0 }) {
  const dx = (x - v.x) * v.scale;
  const dz = (z - v.z) * v.scale;
  const c = Math.cos(v.rot);
  const s = Math.sin(v.rot);
  out.x = v.w / 2 + dx * c + dz * s;
  out.y = v.h / 2 - dx * s + dz * c;
  return out;
}

/**
 * CSS pixels of a view to a world point.
 * @param {MapView} v @param {number} sx @param {number} sy @param {{x: number, z: number}} [out]
 */
export function toWorld(v, sx, sy, out = { x: 0, z: 0 }) {
  const px = (sx - v.w / 2) / v.scale;
  const py = (sy - v.h / 2) / v.scale;
  const c = Math.cos(v.rot);
  const s = Math.sin(v.rot);
  out.x = v.x + px * c - py * s;
  out.z = v.z + px * s + py * c;
  return out;
}

export class MapData {
  /** @param {import('../core/engine.js').Ctx} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    const city = ctx.city;
    const o = city.manifest.overview;
    const b = city.bounds;
    /** World rectangle the plan covers. */
    this.rect = o
      ? { minX: o.minE, maxX: o.maxE, minZ: -o.maxN, maxZ: -o.minN }
      : { minX: b.minE, maxX: b.maxE, minZ: -b.maxN, maxZ: -b.minN };
    this.width = this.rect.maxX - this.rect.minX;
    this.height = this.rect.maxZ - this.rect.minZ;
    /** The ground picture, once loaded. @type {ImageBitmap|HTMLImageElement|null} */
    this.overview = null;
    /** Footprints from the worker, once loaded. */
    this.fp = null;
    /** @type {Map<string, number>} tile key -> index into `fp.tiles` */
    this._tileIndex = new Map();
    /** Pre-rendered whole-city raster. @type {HTMLCanvasElement|null} */
    this.base = null;
    /** Pixels per metre of `base`. */
    this.baseScale = BASE_LONG_SIDE / Math.max(this.width, this.height, 1);
    /** True when the footprints are baked into `base`. */
    this.baseHasBuildings = false;
    /**
     * Drawn over the plan and under the markers, in world metres: the streets walked (walks.js).
     * @type {((g: CanvasRenderingContext2D, v: MapView) => void)|null}
     */
    this.overlay = null;
    /** Bumped whenever a redraw would show something new. */
    this.version = 0;
    /** 'idle' | 'loading' | 'ready' */
    this.state = 'idle';
    this._listeners = [];
    this._disposed = false;
  }

  /** Call `fn()` whenever new map data is ready to be drawn. @returns {() => void} unsubscribe */
  onChange(fn) {
    this._listeners.push(fn);
    return () => {
      const k = this._listeners.indexOf(fn);
      if (k >= 0) this._listeners.splice(k, 1);
    };
  }

  /** What lies over the plan has changed (`overlay`, the flag `visited` of a place): draw again. */
  touch() {
    this._changed();
  }

  _changed() {
    this.version++;
    for (const fn of this._listeners.slice()) {
      try {
        fn();
      } catch (err) {
        console.error('[ui] map listener threw', err);
      }
    }
  }

  dispose() {
    this._disposed = true;
    this._listeners.length = 0;
    if (this.overview && typeof this.overview.close === 'function') this.overview.close();
    this.overview = null;
    this.base = null;
    this.fp = null;
  }

  /**
   * Start loading the ground picture and the footprints (once). Safe to call often.
   * @returns {Promise<void>} settles when both have loaded or failed
   */
  load() {
    if (this._loading) return this._loading;
    const { city, workers, engine } = this.ctx;
    const m = city.manifest;
    this.state = 'loading';
    const jobs = [];
    this._overviewPending = !city.error && !!(m.overview && m.overview.file);
    if (this._overviewPending) {
      jobs.push(
        this._loadImage(city.dataUrl(m.overview.file))
          .then(
            (img) => {
              if (!this._disposed) this.overview = img;
            },
            (err) => console.warn(`[ui] the map has no ground picture: ${err && err.message}`),
          )
          .then(() => {
            this._overviewPending = false;
            if (!this._disposed) this._bake();
          }),
      );
    } else {
      this._bake();
    }
    // The far file exists for every baked city; a hand-made test city has no chunks and no far file.
    if (!city.error && Array.isArray(m.chunks) && m.chunks.length > 0) {
      jobs.push(
        workers.call('uimap.footprints', { url: city.dataUrl('far.vwz'), tileSize: city.tileSize }, { priority: -1e6 }).then(
          (fp) => {
            if (this._disposed) return;
            this.fp = fp;
            for (let t = 0; t < fp.tiles.length / 2; t++) this._tileIndex.set(`${fp.tiles[2 * t]}_${fp.tiles[2 * t + 1]}`, t);
            if (this._overviewPending) this._changed();
            else this._bake();
          },
          (err) => console.warn(`[ui] the map has no buildings: ${err && err.message}`),
        ),
      );
    }
    this._loading = Promise.all(jobs).then(() => {
      this.state = 'ready';
      this._changed();
    });
    // The loading screen and the screenshot tool wait for it.
    if (engine && engine.busy) engine.busy.track(this._loading, 'карта');
    return this._loading;
  }

  /**
   * True when a world point lies inside a building footprint. False while the footprints have not loaded.
   * @param {number} x @param {number} z
   */
  insideBuilding(x, z) {
    const fp = this.fp;
    if (!fp) return false;
    const T = this.ctx.city.tileSize;
    const ti = Math.floor(x / T);
    const tj = Math.floor(-z / T);
    const { tileStart, polyStart, coords } = fp;
    // A footprint is filed under one tile but may reach into its neighbours.
    for (let i = ti - 1; i <= ti + 1; i++) {
      for (let j = tj - 1; j <= tj + 1; j++) {
        const t = this._tileIndex.get(`${i}_${j}`);
        if (t === undefined) continue;
        for (let p = tileStart[t]; p < tileStart[t + 1]; p++) {
          const a = polyStart[p];
          const b = polyStart[p + 1];
          let inside = false;
          for (let q = a, prev = b - 1; q < b; prev = q++) {
            const xq = coords[2 * q];
            const zq = coords[2 * q + 1];
            const xp = coords[2 * prev];
            const zp = coords[2 * prev + 1];
            if (zq > z !== zp > z && x < ((xp - xq) * (z - zq)) / (zp - zq) + xq) inside = !inside;
          }
          if (inside) return true;
        }
      }
    }
    return false;
  }

  /**
   * The point itself when it is in the open, else the nearest open spot found on rings around it (a street
   * or a courtyard), so that a traveller on foot does not arrive inside a wall.
   * @param {number} x @param {number} z @param {number} [maxRadius] metres
   * @returns {{x: number, z: number, moved: boolean}}
   */
  freeSpotNear(x, z, maxRadius = 90) {
    if (!this.insideBuilding(x, z)) return { x, z, moved: false };
    for (let r = 3; r <= maxRadius; r += 3) {
      const n = Math.max(8, Math.round(r * 1.2));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const px = x + Math.sin(a) * r;
        const pz = z - Math.cos(a) * r;
        // A little clearance, so that the spot is not a sliver between two walls.
        if (this.insideBuilding(px, pz)) continue;
        if (this.insideBuilding(px + 1.2, pz) || this.insideBuilding(px - 1.2, pz) || this.insideBuilding(px, pz + 1.2) || this.insideBuilding(px, pz - 1.2)) continue;
        return { x: px, z: pz, moved: true };
      }
    }
    return { x, z, moved: false };
  }

  async _loadImage(url) {
    // fetch + createImageBitmap keeps canvases untainted in a sandboxed frame and decodes off the main thread.
    if (typeof createImageBitmap === 'function') {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const o = this.ctx.city.manifest.overview || {};
        const small = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (o.width || 0) * (o.height || 0) > 20e6;
        if (small && o.width > 2048) {
          try {
            return await createImageBitmap(blob, { resizeWidth: 2048, resizeHeight: Math.round((2048 * o.height) / o.width), resizeQuality: 'high' });
          } catch {
            // options unsupported: decode at full size
          }
        }
        return await createImageBitmap(blob);
      } catch (err) {
        if (err && /HTTP 4/.test(err.message)) throw err;
        // fall through to a plain image element
      }
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`cannot load ${url}`));
      img.src = url;
    });
  }

  /**
   * (Re)build the whole-city raster from what has loaded so far: water, the ground picture, then the
   * footprints a slice at a time so that the page never stalls.
   */
  _bake() {
    const gen = (this._bakeGen = (this._bakeGen || 0) + 1);
    const s = this.baseScale;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(this.width * s));
    c.height = Math.max(1, Math.round(this.height * s));
    const g = c.getContext('2d');
    g.fillStyle = this.overview ? WATER : LAND;
    g.fillRect(0, 0, c.width, c.height);
    if (this.overview) {
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.overview, 0, 0, c.width, c.height);
    }
    this.base = c;
    this.baseHasBuildings = false;
    this._changed();
    const fp = this.fp;
    if (!fp) return;
    const tilesN = fp.tiles.length / 2;
    const STEP = 160;
    const slice = (t0) => {
      if (this._disposed || gen !== this._bakeGen) return;
      g.save();
      g.scale(s, s);
      g.translate(-this.rect.minX, -this.rect.minZ);
      const t1 = Math.min(tilesN, t0 + STEP);
      for (let era = 0; era < 3; era++) {
        g.beginPath();
        for (let t = t0; t < t1; t++) tracePolys(g, fp, t, era);
        g.fillStyle = BUILDING[era];
        g.fill();
      }
      g.restore();
      if (t1 < tilesN) {
        setTimeout(slice, 0, t1);
      } else {
        this.baseHasBuildings = true;
        this._changed();
      }
    };
    slice(0);
  }

  /**
   * Draw the plan into a 2D context whose transform maps CSS pixels (the caller applies the device pixel
   * ratio).
   * @param {CanvasRenderingContext2D} g
   * @param {MapView} v
   */
  draw(g, v) {
    const r = this.rect;
    g.save();
    g.fillStyle = WATER;
    g.fillRect(0, 0, v.w, v.h);
    g.translate(v.w / 2, v.h / 2);
    if (v.rot) g.rotate(-v.rot);
    g.scale(v.scale, v.scale);
    g.translate(-v.x, -v.z);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const far = v.scale < this.baseScale * 1.7;
    if (far && this.base && (this.baseHasBuildings || !this.fp)) {
      g.drawImage(this.base, r.minX, r.minZ, this.width, this.height);
    } else {
      if (this.overview) {
        g.drawImage(this.overview, r.minX, r.minZ, this.width, this.height);
      } else {
        g.fillStyle = LAND;
        g.fillRect(r.minX, r.minZ, this.width, this.height);
      }
      if (this.fp) this._drawBuildings(g, v);
    }
    if (this.overlay) this.overlay(g, v);
    g.restore();
  }

  _drawBuildings(g, v) {
    const fp = this.fp;
    const T = this.ctx.city.tileSize;
    const reach = Math.hypot(v.w, v.h) / 2 / v.scale + 60;
    const i0 = Math.floor((v.x - reach) / T);
    const i1 = Math.floor((v.x + reach) / T);
    const j0 = Math.floor((-v.z - reach) / T);
    const j1 = Math.floor((-v.z + reach) / T);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 2500) return; // far too many tiles for vectors: the raster handles it
    const list = [];
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const t = this._tileIndex.get(`${i}_${j}`);
        if (t !== undefined) list.push(t);
      }
    }
    const outline = v.scale >= 0.45;
    for (let era = 0; era < 3; era++) {
      g.beginPath();
      for (const t of list) tracePolys(g, fp, t, era);
      g.fillStyle = BUILDING[era];
      g.fill();
      if (outline) {
        g.lineWidth = Math.min(1.1, 0.5 + v.scale * 0.3) / v.scale;
        g.strokeStyle = OUTLINE;
        g.stroke();
      }
    }
  }
}

/** Add the polygons of one tile and one era to the current path. */
function tracePolys(g, fp, t, era) {
  const { tileStart, polyStart, coords } = fp;
  const eras = fp.era;
  for (let p = tileStart[t]; p < tileStart[t + 1]; p++) {
    if (eras[p] !== era) continue;
    const a = polyStart[p];
    const b = polyStart[p + 1];
    g.moveTo(coords[2 * a], coords[2 * a + 1]);
    for (let q = a + 1; q < b; q++) g.lineTo(coords[2 * q], coords[2 * q + 1]);
    g.closePath();
  }
}

/* ------------------------------------------------------------------------------------ overlays */

const GOLD = '#e2c377';

/**
 * Draw place markers (and, where they fit, their names) on top of a plan.
 * @param {CanvasRenderingContext2D} g
 * @param {MapView} v
 * @param {import('./worldInfo.js').Place[]} places
 * @param {Object} [opts]
 * @param {boolean} [opts.labels] draw names (default true)
 * @param {number} [opts.maxLabels]
 * @param {string|null} [opts.active] id of the highlighted place
 * @param {string} [opts.font]
 * @param {Array<{x0: number, y0: number, x1: number, y1: number}>} [opts.avoid] screen boxes names keep clear of
 * @returns {Array<{id: string, x: number, y: number}>} screen positions of the visible markers
 */
export function drawPlaces(g, v, places, opts = {}) {
  const out = [];
  const p = { x: 0, y: 0 };
  const labels = opts.labels !== false;
  const boxes = [];
  const font = opts.font || '600 12px system-ui, sans-serif';
  g.save();
  g.font = font;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const maxLabels = opts.maxLabels || 40;
  // Markers first, all of them, so that no dot is painted over a name; then the names, each where it hits
  // neither another name nor another dot (right of its dot by preference, else left).
  const shown = [];
  for (const place of places) {
    toScreen(v, place.mapX ?? place.x, place.mapZ ?? place.z, p); // a far place is pinned to the edge of the city
    if (p.x < -20 || p.y < -20 || p.x > v.w + 20 || p.y > v.h + 20) continue;
    const active = opts.active === place.id;
    const r = active ? 5.5 : place.visited ? 5 : place.inCity ? 4 : 3;
    shown.push({ place, x: p.x, y: p.y, r, active });
    out.push({ id: place.id, x: p.x, y: p.y });
  }
  for (const m of shown) {
    g.beginPath();
    g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    g.fillStyle = m.active ? '#fff3d0' : GOLD;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(28, 24, 18, 0.9)';
    g.stroke();
    if (!m.place.visited) continue;
    // been there: a tick on the marker
    g.beginPath();
    g.moveTo(m.x - 2.4, m.y + 0.1);
    g.lineTo(m.x - 0.7, m.y + 1.9);
    g.lineTo(m.x + 2.5, m.y - 1.9);
    g.stroke();
  }
  if (labels) {
    // Screen parts that are not to be written over (the buttons on the map).
    if (opts.avoid) for (const b of opts.avoid) boxes.push(b);
    const hits = (box, self) =>
      boxes.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0) ||
      shown.some((d) => d !== self && box.x0 < d.x + d.r && box.x1 > d.x - d.r && box.y0 < d.y + d.r && box.y1 > d.y - d.r);
    let drawn = 0;
    // The highlighted place gets its name first, whatever its rank.
    const order = shown.filter((m) => m.active).concat(shown.filter((m) => !m.active));
    for (const m of order) {
      if (drawn >= maxLabels && !m.active) continue;
      // A dot just off the edge still shows its rim, but its name would be cut.
      if (!m.active && (m.x < 0 || m.y < 8 || m.x > v.w || m.y > v.h - 8)) continue;
      const text = m.place.label;
      const tw = g.measureText(text).width;
      const right = { x0: m.x + m.r + 2, y0: m.y - 8, x1: m.x + m.r + 8 + tw, y1: m.y + 8 };
      const left = { x0: m.x - m.r - 8 - tw, y0: m.y - 8, x1: m.x - m.r - 2, y1: m.y + 8 };
      const fitsR = right.x1 <= v.w - 2;
      let box = null;
      if (fitsR && !hits(right, m)) box = right;
      else if (left.x0 >= 2 && !hits(left, m)) box = left;
      else if (m.active) box = fitsR ? right : left;
      if (!box) continue;
      boxes.push(box);
      const lx = box.x0 + 3;
      g.lineWidth = 3.5;
      g.strokeStyle = 'rgba(22, 24, 34, 0.88)';
      g.strokeText(text, lx, m.y + 0.5);
      g.fillStyle = m.active ? '#fff7dd' : '#f6f0e1';
      g.fillText(text, lx, m.y + 0.5);
      drawn++;
    }
  }
  g.restore();
  return out;
}

/**
 * Draw the player: an arrow pointing where they look, with a faint view cone.
 * @param {CanvasRenderingContext2D} g
 * @param {MapView} v
 * @param {number} x @param {number} z world position
 * @param {number} yaw compass radians
 * @param {number} [size] arrow size in CSS pixels
 */
export function drawPlayer(g, v, x, z, yaw, size = 9) {
  const p = toScreen(v, x, z);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(yaw - v.rot);
  const cone = size * 4.2;
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, cone);
  grad.addColorStop(0, 'rgba(255, 244, 214, 0.42)');
  grad.addColorStop(1, 'rgba(255, 244, 214, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, cone, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(0, -size);
  g.lineTo(size * 0.72, size * 0.8);
  g.lineTo(0, size * 0.36);
  g.lineTo(-size * 0.72, size * 0.8);
  g.closePath();
  g.fillStyle = '#c8452f';
  g.fill();
  g.lineWidth = 1.6;
  g.lineJoin = 'round';
  g.strokeStyle = '#fff8ea';
  g.stroke();
  g.restore();
}
