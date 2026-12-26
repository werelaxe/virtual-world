/**
 * The soft shade of the houses: keeps the field of skyfield.js (how much sky a point sees) laid round the player and
 * hands it to every lit material through `skyUniforms` (patches.js). Owned by the lighting system.
 *
 * - The houses come from the lookup data of the tiles (`ctx.world.tiles.query`): the solids of the near tiles and of the
 *   hand-built landmarks. Each set is turned into a height map once, in a worker, and kept here (some 130 KB a tile).
 * - The field is computed in a worker for a window of 576 m that moves in steps of `STEP`. On the ground that two
 *   windows share they are equal, and the window fades out `FADE_OUT` metres from the player, inside its edge: the
 *   move cannot be seen. When houses arrive or go, the values slide to the new ones within `EASE` seconds.
 * - High over the roofs the effect fades out (`HIGH`), and above that nothing is computed: from there the window would
 *   show as a dark disc in the city.
 * - A set of solids is copied to the worker at most twice a frame, the field is asked for once every 32 m; the
 *   page itself only copies bytes (330 KB to the graphics card per update).
 */
import { skyUniforms } from './patches.js';
import { CELL, REACH, SIDE } from './skyfield.js';

const SIZE = SIDE * CELL;
const STEP = 32;
/** Metres from the player over which the effect fades to nothing. */
const FADE_IN = 140;
const FADE_OUT = 236;
/** Heights of the eye between which it fades out, metres. */
const HIGH = [55, 130];
const EASE = 0.8;
/**
 * What is left of the ambient light where no sky is seen [E], by day and at night (when the lit windows of a yard give
 * their share), and its colour under sunlit fronts (luminance 1).
 */
export const FLOOR = 0.52;
export const FLOOR_NIGHT = 0.7;
const WARM = [1.09, 0.995, 0.86];
/**
 * The light of a yard after dark. Where little sky is seen the houses stand close, and what lights the ground and the walls
 * there is not the sky but their windows: `stairs` (the stair windows and the lamps over the doors, all night) and
 * `flats` times the lit share of the windows (`env.windowLight`), radiance in the units of `env.ambientSky`, added to it
 * where the houses stand close all round (patches.js `uVwSkyYard`). [E], tuned so that the unlit wall beside a lit window reads as life.md 10.3 has
 * it (panes 3-6 times as light; walls 55-80 of 255, asphalt 30-45); a yard was 40 : 1, a hole behind the lit street.
 */
export const YARD = Object.freeze({ stairs: 0.022, flats: 0.15 });
/** Its colour, luminance 1: mostly warm white lamps, some cold ones (life.md 10.5). */
const WINDOWS = [1.24, 0.965, 0.64];

/**
 * How light it gets in a yard, as radiance (pure). @param {number} windowLight share of lit windows 0..0.7
 * @param {number} adapt 0..1 how far the eye has got used to the dark (atmosphere.js `lampAdapt`: 0.25 by day,
 * when the windows add nothing)
 */
export function yardLight(windowLight, adapt) {
  return clamp01(((adapt || 0) - 0.25) / 0.75) * (YARD.stairs + YARD.flats * Math.max(0, windowLight || 0));
}
/** Rasters started per frame. */
const PER_FRAME = 2;
/** Solids that are houses, by their id in the store: tiles and landmarks, not benches, fences and bridges. */
const HOUSE = /^(b|lm):/;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class SkyLight {
  /** @param {import('../../core/engine.js').Ctx} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    /** id -> { set, raster, state } of the sets in reach. */
    this.maps = new Map();
    this._version = -1;
    this._scan = [1e9, 1e9];
    this._dirty = true;
    /** Sets whose height map is still to come. */
    this._waiting = 0;
    this._wait = 0;
    this._job = false;
    this._token = 0;
    this._off = false;
    /** North-west corner of the window the texture holds, or null. */
    this.at = null;
    /** Window of the last field asked for. */
    this._asked = null;
    this._target = null;
    this._ease = 0;
    this.strength = 0;
    this.stats = { maps: 0, bytes: 0, windows: 0, fieldMs: 0, applyMs: 0, scanMs: 0 };
  }

  /**
   * One frame.
   * @param {number} dt seconds @param {import('three').Camera} camera @param {boolean} on the setting
   * @param {number} sunny 0..1 how much the sun lights the fronts
   */
  update(dt, camera, on, sunny) {
    const box = skyUniforms.uVwSkyBox.value;
    const { engine, world } = this.ctx;
    const e = camera.matrixWorld.elements;
    const x = e[12];
    const z = e[14];
    const high = 1 - clamp01((e[13] - HIGH[0]) / (HIGH[1] - HIGH[0]));
    const store = world && world.tiles && world.tiles.query;
    if (!on || !store || !(high > 0) || !Number.isFinite(x + z)) {
      box[3] = 0;
      this.strength = 0;
      if (!on && this.maps.size) this._forget();
      this._busy(false);
      return;
    }
    this._follow(store, x, z);
    this._ask(dt, x, z);
    this._slide(dt);
    if (!this.at) {
      box[3] = 0;
      return;
    }
    this.strength = engine && engine.shot ? 1 : Math.min(1, this.strength + dt / EASE);
    box[0] = this.at.x;
    box[1] = this.at.z;
    box[2] = 1 / SIZE;
    box[3] = this.strength * high * high * (3 - 2 * high);
    // the middle of the fade: the player, held back when the window has not caught up
    const f = skyUniforms.uVwSkyFade.value;
    const slack = SIZE / 2 - FADE_OUT - 2 * CELL;
    const mx = this.at.x + SIZE / 2;
    const mz = this.at.z + SIZE / 2;
    f[0] = Math.min(mx + slack, Math.max(mx - slack, x));
    f[1] = Math.min(mz + slack, Math.max(mz - slack, z));
    f[2] = FADE_IN;
    f[3] = 1 / (FADE_OUT - FADE_IN);
    const c = skyUniforms.uVwSkyFloor.value;
    const s = clamp01(sunny);
    const env = this.ctx.env;
    const floor = FLOOR + (FLOOR_NIGHT - FLOOR) * clamp01((env && env.night) || 0);
    const yard = env ? yardLight(env.windowLight, env.lampAdapt) : 0;
    const sky = env && env.ambientSky ? env.ambientSky : null;
    const add = skyUniforms.uVwSkyYard.value;
    for (let k = 0; k < 3; k++) {
      c[k] = floor * (1 + (WARM[k] - 1) * s);
      // the shader multiplies the light of the sky by this: what the windows add is reckoned in shares of it
      add[k] = yard > 0 && sky ? (yard * WINDOWS[k]) / Math.max(k ? (k > 1 ? sky.b : sky.g) : sky.r, 0.004) : 0;
    }
  }

  /** Keep a height map of every set of houses within reach of the window. */
  _follow(store, x, z) {
    const far = Math.abs(x - this._scan[0]) + Math.abs(z - this._scan[1]) > STEP;
    if (store.version !== this._version || far) {
      const t = performance.now();
      this._version = store.version;
      this._scan[0] = x;
      this._scan[1] = z;
      const r = SIZE / 2 + REACH + STEP;
      for (const [id, m] of this.maps) {
        if (store._sets.get(id) === m.set && near(m.set, x, z, r + 100)) continue;
        this.maps.delete(id);
        if (m.raster) this._dirty = true;
      }
      for (const [id, set] of store._sets) {
        if (!HOUSE.test(id) || !set.triGrid || this.maps.has(id) || !near(set, x, z, r)) continue;
        this.maps.set(id, { set, raster: null, state: 'new' });
      }
      this.stats.scanMs = performance.now() - t;
    }
    let left = PER_FRAME;
    this._waiting = 0;
    for (const m of this.maps.values()) {
      if (m.state === 'done') continue;
      this._waiting++;
      if (m.state !== 'new' || left <= 0) continue;
      left--;
      m.state = 'running';
      const { ox, oz, segs, tris } = m.set;
      this.ctx.workers.call('skylight.raster', { ox, oz, segs, tris }, { priority: -1 }).then(
        (raster) => {
          m.state = 'done';
          m.raster = raster;
          this._dirty = true;
        },
        () => {
          m.state = 'done';
        },
      );
    }
  }

  /** Ask for a new field when the player has walked on or the houses have changed. */
  _ask(dt, x, z) {
    const wx = Math.round(x / STEP) * STEP - SIZE / 2;
    const wz = Math.round(z / STEP) * STEP - SIZE / 2;
    const moved = !this._asked || this._asked.x !== wx || this._asked.z !== wz;
    const wanted = this._dirty || moved;
    this._busy(wanted || this._job || this._waiting > 0);
    if (!wanted || this._job) return;
    // houses arrive a tile at a time: wait for the rest of them, but not for long
    this._wait += dt;
    if (this._waiting > 0 && (!this.at || this.ctx.engine.shot || this._wait < 1.5)) return;
    this._wait = 0;
    this._dirty = false;
    this._asked = { x: wx, z: wz };
    this._job = true;
    const rasters = [];
    for (const { raster: r } of this.maps.values()) {
      if (r && r.x < wx + SIZE + REACH && r.x + r.cols > wx - REACH && r.z < wz + SIZE + REACH && r.z + r.rows > wz - REACH) rasters.push(r);
    }
    this.ctx.workers.call('skylight.field', { rasters, x: wx, z: wz }, { priority: -2 }).then(
      (res) => {
        this._job = false;
        if (this._off) return;
        this.stats.windows++;
        this.stats.fieldMs = res.ms;
        this._take(res.data, wx, wz);
      },
      () => {
        this._job = false;
      },
    );
  }

  /** A new field has come: move the old values under the new window and slide from there. */
  _take(data, x, z) {
    const t = performance.now();
    const tex = skyUniforms.uVwSkyMap.value;
    const cur = tex.image.data;
    if (!this.at || this.ctx.engine.shot) {
      cur.set(data);
      this._target = null;
    } else {
      const dx = (x - this.at.x) / CELL;
      const dz = (z - this.at.z) / CELL;
      const next = data.slice();
      const n = SIDE - Math.abs(dx);
      if (n > 0) {
        for (let j = Math.max(0, -dz); j < Math.min(SIDE, SIDE - dz); j++) {
          const from = ((j + dz) * SIDE + Math.max(0, dx)) * 4;
          next.set(cur.subarray(from, from + n * 4), (j * SIDE + Math.max(0, -dx)) * 4);
        }
      }
      cur.set(next);
      this._target = data;
      this._ease = EASE;
    }
    this.at = { x, z };
    tex.needsUpdate = true;
    this.stats.applyMs = performance.now() - t;
    this.stats.maps = this.maps.size;
    this.stats.bytes = 0;
    for (const m of this.maps.values()) if (m.raster) this.stats.bytes += 2 * m.raster.top.length;
  }

  _slide(dt) {
    const to = this._target;
    if (!to) return;
    const tex = skyUniforms.uVwSkyMap.value;
    const cur = tex.image.data;
    const last = this._ease <= dt;
    const k = last ? 1 : dt / this._ease;
    this._ease -= dt;
    let open = false;
    for (let i = 0; i < cur.length; i++) {
      const d = to[i] - cur[i];
      if (d === 0) continue;
      const s = last ? d : Math.round(d * k) || (d > 0 ? 1 : -1);
      cur[i] += s;
      if (s !== d) open = true;
      tex.needsUpdate = true;
    }
    if (!open) this._target = null;
  }

  /** Keep the engine busy (loading) until the first shade is there; a picture waits for every one. */
  _busy(on) {
    const busy = this.ctx.engine && this.ctx.engine.busy;
    if (!busy) return;
    if (on && !this._token && (this.ctx.engine.shot || !this.at)) this._token = busy.begin('skylight');
    else if (!on && this._token) {
      busy.end(this._token);
      this._token = 0;
    }
  }

  _forget() {
    this.maps.clear();
    this._version = -1;
    this._dirty = true;
    this._asked = null;
    this._target = null;
    this.at = null;
  }

  dispose() {
    this._off = true;
    this._forget();
    this._busy(false);
    skyUniforms.uVwSkyBox.value[3] = 0;
  }
}

/** Does a set of solids come within `r` metres of a point (as a square)? */
function near(set, x, z, r) {
  const g = set.triGrid || set.segGrid;
  const x0 = set.ox + g.minX;
  const z0 = set.oz + g.minZ;
  return x0 < x + r && x0 + g.cols * g.cell > x - r && z0 < z + r && z0 + g.rows * g.cell > z - r;
}
