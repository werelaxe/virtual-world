/**
 * The relief of the city on the main thread (`ctx.world.relief`): the height of the ground above the sea, for whoever has to
 * know that a street climbs. Design: docs/design/relief.md. In the workers: `src/world/relief/field.js`.
 *
 * The simulations, the player, collision and all distances live in the **flat frame**: y = height above the local ground. The
 * vertex stage adds the ground (`src/world/relief/shader.js`): `y_drawn = y + H(x, z) - H(camera)`. So nobody needs this
 * object to stand on the ground. It is for:
 *
 * - `waterY(x, z)`: the water in the flat frame (`-2.6` in a flat city, the bank's height below the ground in a hilly one);
 * - true heights: `h(x, z)` metres above sea, `lift(x, z)` = what the vertex stage adds at a point just now, for own frustum tests
 *   and everything that is drawn without the patched chunks;
 * - workers that do not get a tile (far ground, landmarks): `patch(...)`, read with `fieldOfPatch`.
 *
 * **It always exists.** A city without relief has a flat one (`on` false, every height 0), and then no shader, no buffer and no
 * triangle differs from a build without this file: `shader.js` is not even loaded.
 *
 * Which city has one: `manifest.relief = { file: 'relief.vwz', step: 25, on: true }`. While `on` is missing the hills are there on
 * request only: `?relief=1` in the address switches them on, `?relief=0` off, `?relief=test` on with the self-test on the screen
 * (`relief/selftest.js`). At every start the graphics card is asked for 4096 heights; when it reckons them wrongly the city stays
 * flat and says so.
 */
import { CELL, STEP, UNIT, cutPatch, lattice, latticeSlope } from './relief/field.js';

/** Height above sea at which the frame of the shadow maps is fixed, metres (`uReliefK.y`). */
export const RELIEF_FIX = 150;
/** Names of the drawing modes and the define each puts on a material (see `reliefMode`). */
const MODES = { normal: 'VW_RELIEF_NORMAL', water: 'VW_RELIEF_WATER', anchor: 'VW_RELIEF_ANCHOR', off: 'VW_RELIEF_OFF' };
/** Beyond this radius a sphere is taken to span the whole city, metres. */
const WIDE = 4000;

const _slope = [0, 0];
const _span = [0, 0];

export class Relief {
  /** @param {{waterLevel?: number}} [city] */
  constructor(city) {
    /** True when the city has hills and they are drawn. */
    this.on = false;
    /** Water level of the flat frame (the manifest's), also the origin of the `water` drawing mode. */
    this.waterLevel = city && Number.isFinite(city.waterLevel) ? city.waterLevel : -2.6;
    /** @type {{e0: number, n0: number, w: number, h: number, data: Uint16Array}|null} */
    this.grid = null;
    /** @type {ReturnType<import('./relief/field.js').reliefTable>|null} */
    this.table = null;
    /**
     * The uniform `uReliefK` of every material, by reference: x = height the picture is drawn against (H at the camera, RELIEF_FIX in
     * a shadow map), y = RELIEF_FIX, z = metres per unit of the texture (0 = no relief in this picture), w = minus the water level.
     */
    this.K = new Float32Array(4);
    /** Scenes drawn on the hills: the world, and the one of the self-test. @type {Set<Object>} */
    this.scenes = new Set();
    /** Why the hills are off although they were asked for (Russian, for the screen), or ''. */
    this.problem = '';
    /** The lattice on the graphics card, once installed. @type {import('three').DataTexture|null} */
    this.texture = null;
    /** Result of the start-up test (relief/selftest.js), or null. */
    this.test = null;
  }

  /** Take the decoded lattice in use. Drawing needs `installRelief` too. */
  use(grid, table) {
    this.grid = grid;
    this.table = table;
    this.on = true;
    this.K[0] = this.K[1] = RELIEF_FIX;
    this.K[2] = UNIT;
    this.K[3] = -this.waterLevel;
    return this;
  }

  /** Metres above sea of the ground at a world point; 0 in a flat city. */
  h(x, z) {
    const g = this.grid;
    return g ? UNIT * lattice(g.data, g.w, g.h, (x - g.e0) / STEP, (-z - g.n0) / STEP, 2, 0) : 0;
  }

  /** Ground minus water level, metres; 0 farther than 60 m from water. In a flat city the constant drop. */
  drop(x, z) {
    const g = this.grid;
    return g ? UNIT * lattice(g.data, g.w, g.h, (x - g.e0) / STEP, (-z - g.n0) / STEP, 2, 1) : -this.waterLevel;
  }

  /** y of the water surface in the flat frame. */
  waterY(x, z) {
    if (!this.grid) return this.waterLevel;
    const d = this.drop(x, z);
    return d > 0 ? -d : this.waterLevel;
  }

  /** Smooth slope: `out[0]` metres up per metre east (+x), `out[1]` per metre south (+z). */
  grad(x, z, out = [0, 0]) {
    const g = this.grid;
    out[0] = out[1] = 0;
    if (!g) return out;
    latticeSlope(g.data, g.w, g.h, (x - g.e0) / STEP, (-z - g.n0) / STEP, _slope, 2, 0);
    out[0] = (_slope[0] * UNIT) / STEP;
    out[1] = (-_slope[1] * UNIT) / STEP;
    return out;
  }

  /** Height above sea the picture is drawn against at the moment: H at the camera, RELIEF_FIX while a shadow map is drawn. */
  get ref() {
    return this.K[0];
  }

  /** H under the camera of the last frame. */
  get cam() {
    return this._cam || 0;
  }

  /** The picture of this frame is seen from (x, z). The engine calls it before the systems run and before it draws. */
  frame(x, z) {
    if (!this.on) return;
    this._cam = this.K[0] = this.h(x, z);
  }

  /** What the vertex stage adds to y at a point just now (0 in a flat city): for frustum tests of one's own. */
  lift(x, z) {
    return this.on ? this.h(x, z) - this.K[0] : 0;
  }

  /**
   * Lowest and highest ground within `r` metres of a point, by the table of 250 m cells (may be wider, never narrower).
   * @returns {[number, number]} metres above sea; [0, 0] in a flat city
   */
  range(x, z, r, out = [0, 0]) {
    return this.boxRange(x - r, z - r, x + r, z + r, out);
  }

  /** The same for a rectangle of the plan. */
  boxRange(minX, minZ, maxX, maxZ, out = [0, 0]) {
    const t = this.table;
    out[0] = out[1] = 0;
    if (!t) return out;
    const g = this.grid;
    const S = CELL * STEP;
    if (!(maxX - minX < 2 * WIDE && maxZ - minZ < 2 * WIDE)) {
      out[0] = t.lo;
      out[1] = t.hi;
      return out;
    }
    const i0 = cell((minX - g.e0) / S, t.cols);
    const i1 = cell((maxX - g.e0) / S, t.cols);
    const j0 = cell((-maxZ - g.n0) / S, t.rows);
    const j1 = cell((-minZ - g.n0) / S, t.rows);
    let lo = Infinity;
    let hi = -Infinity;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const o = 4 * (j * t.cols + i);
        if (t.own[o] < lo) lo = t.own[o];
        if (t.own[o + 1] > hi) hi = t.own[o + 1];
      }
    }
    out[0] = lo;
    out[1] = hi;
    return out;
  }

  /**
   * Where the things of a sphere of the flat frame are drawn just now: `out.x, .y, .z, .r` of a sphere that holds them all, also
   * those drawn in water mode (at the level of the river instead of its bank).
   */
  sphere(x, y, z, r, out) {
    out.x = x;
    out.y = y;
    out.z = z;
    out.r = r;
    if (!this.on || !(r >= 0) || this.K[2] === 0) return out;
    const t = this.table;
    const g = this.grid;
    const h = this.h(x, z);
    let up;
    let down;
    let deep = 0;
    const S = CELL * STEP;
    if (r <= S) {
      const o = 4 * (cell((-z - g.n0) / S, t.rows) * t.cols + cell((x - g.e0) / S, t.cols));
      const s = t.near[o + 2] * r;
      up = Math.min(s, t.near[o + 1] - h);
      down = Math.min(s, h - t.near[o]);
      deep = Math.max(0, t.near[o + 3] + this.waterLevel);
    } else {
      this.range(x, z, r, _span);
      up = _span[1] - h;
      down = h - _span[0];
      deep = 12;
    }
    down += deep;
    out.y = y + h - this.K[0] + (up - down) / 2;
    out.r = r + (up + down) / 2;
    return out;
  }

  /**
   * A rectangle of the lattice for a worker task (city metres east / north, south-west corner and size), with `margin` posts past
   * every side. Read it there with `fieldOfPatch(patch, e, n)`.
   * @returns {import('./relief/field.js').ReliefPatch|null} null in a flat city
   */
  patch(e, n, sizeE, sizeN, margin) {
    return this.on ? cutPatch(this.grid, e, n, sizeE, sizeN, margin) : null;
  }

  /** The ground of a chunk file, `tiles.loadChunk` gives every tile its part (`tile.h`). @param {string} key `"<ci>_<cj>"` */
  chunkPatch(key, city) {
    if (!this.on) return null;
    const [ci, cj] = key.split('_').map(Number);
    const size = city.chunkTiles * city.tileSize;
    return this.patch(ci * size, cj * size, size, size);
  }
}

function cell(v, n) {
  return v >= 0 ? (v < n ? Math.floor(v) : n - 1) : 0;
}

let current = new Relief();

/** The relief of the running city, for modules without a `ctx`. Never null; flat until a hilly city has been loaded. */
export function currentRelief() {
  return current;
}

/** The engine names the relief of its city. */
export function setCurrentRelief(relief) {
  current = relief;
  return relief;
}

/**
 * How a material is drawn on the hills. Does nothing in a flat city: no define, the same program as ever. Call it when the
 * material is made (after `ctx.world.relief` is there: any time from the start of the systems on).
 *
 * - nothing asked: the thing follows the ground, normals as they are. Right for everything that stands on the ground.
 * - `'normal'`: lay the normals on the slope as well (ground, paint, lawns, far ground).
 * - `'water'`: things made for the water level of the flat city (y = -2.6): sheet, boats, wakes, ice. They stand at the river's level.
 * - `'anchor'`: one height for the whole object (or instance), that of its origin: bursts, steam columns.
 * - `'off'`: not part of the city (something fixed to the camera).
 * @template {import('three').Material} T
 * @param {T} material @param {'normal'|'water'|'anchor'|'off'} mode @param {Relief} [relief]
 * @returns {T}
 */
export function reliefMode(material, mode, relief = current) {
  if (!relief.on) return material;
  if (!MODES[mode]) throw new Error(`reliefMode: unknown mode "${mode}"`);
  material.defines = { ...(material.defines || {}), [MODES[mode]]: 1 };
  material.needsUpdate = true;
  return material;
}

/**
 * What the address and the manifest say about the hills.
 * @param {Object} manifest @param {Object<string, string>} [raw] URL parameters
 * @returns {{file: string, test: boolean}|null} null: flat
 */
export function reliefSpec(manifest, raw = {}) {
  const spec = (manifest && manifest.relief) || null;
  const ask = raw.relief;
  if (ask === '0' || (ask === undefined && !(spec && spec.on === true))) return null;
  return { file: (spec && spec.file) || 'relief.vwz', test: ask === 'test' };
}

/**
 * Load the relief of a city and patch the shaders for it. Before the first material is compiled. Never throws: without a file,
 * or on a graphics card that fails the test, the city stays flat and `relief.problem` says why.
 * @param {{relief: Relief, city: import('../core/city.js').City, params: Object, workers: Object, renderer: Object, scene: Object}} o
 * @returns {Promise<Relief>}
 */
export async function loadRelief({ relief, city, params, workers, renderer, scene }) {
  const spec = reliefSpec(city.manifest, params && params.raw);
  if (!spec) return relief;
  try {
    const [res, shader, selftest] = await Promise.all([
      workers.call('tiles.relief', { url: city.dataUrl(spec.file) }, { priority: 4e6, timeout: 120000 }),
      import('./relief/shader.js'),
      import('./relief/selftest.js'),
    ]);
    relief.use(res.grid, res.table);
    const texture = shader.reliefTexture(relief.grid);
    relief.test = selftest.readback(renderer, relief, texture, 64);
    if (!relief.test.ok) {
      relief.on = false;
      relief.K.fill(0);
      relief.grid = relief.table = null;
      texture.dispose();
      relief.problem = `Рельеф выключен: видеокарта считает высоты неверно (${relief.test.text}).`;
      console.warn(`[relief] off, the readback test failed: ${relief.test.text}`);
      return relief;
    }
    relief.texture = texture;
    relief.uninstall = shader.installRelief(relief, renderer, scene, texture);
    relief.wantsTest = spec.test;
  } catch (err) {
    relief.on = false;
    relief.K.fill(0);
    relief.grid = relief.table = null;
    relief.problem = 'Рельеф выключен: не удалось загрузить высоты города.';
    console.warn(`[relief] off: ${(err && err.message) || err}`);
  }
  return relief;
}
