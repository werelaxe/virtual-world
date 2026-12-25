/**
 * System `yards`: what makes a Petersburg courtyard one, on the walls and at their feet (docs/style/architecture.md 6.2, 6.3,
 * street.md 5.4): canopies and lamps over the stair doors, notice boards and glued papers, the yellow gas main with its risers, cable
 * bundles and cables across the yard, barred cellar windows, their pits, the covered ways down, stone gutters and stains under the
 * drainpipes (wet after rain, ice in winter), flower and larder boxes, washing, bicycles, a cat's corner, weeds in the crack of
 * the wall, tyres with flowers, lawn fences and play equipment.
 *
 * - Layout runs in a worker per tile (yards/place.js, task src/workers/tasks/yards.js) over the facade zones, so nothing covers a window or
 *   a door; every choice is seeded from the ids of the map.
 * - Drawing: one InstancedMesh per model (yards/models.js) with the renderer and the lit material of the street
 *   furniture; the stains are decals of one material of their own (yards/material.js).
 * - Light: the plain lamps over the doors within 60 m are sources of `ctx.world.lampLight` while the city's lamps burn, open to
 *   the yard only.
 * - Collision: thin walls `yards:<tile key>` in `ctx.world.tiles.query` round the solid things.
 *
 * Settings («Графика»): `yards.distance` (0 turns the system's drawing off), `yards.density`, `yards.shadows`.
 *
 * `ctx.world.yards`: `{ root, stats(), find(modelId, x, z) }`.
 */
import { Group, Object3D } from 'three';
import { PropRenderer, composeMatrix } from './props/renderer.js';
import { makeUniforms, makeModelMaterial } from './props/material.js';
import { STRIDE, I } from './props/kinds.js';
import { YARD_MODELS, Y } from './yards/models.js';
import { makeStainMaterial } from './yards/material.js';
import { buildItemGrid } from './geom/grid.js';
import { RAYS } from './lamps/catalog.js';

const CATEGORY = 'Графика';

const SETTINGS = [
  {
    key: 'yards.distance',
    label: 'Дальность мелочей во дворах',
    description: 'До этого расстояния видны козырьки, трубы, объявления, велосипеды и прочая мелочь дворов',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 200,
    step: 10,
    unit: 'м',
    default: 90,
    presets: { low: 40, medium: 60, high: 90, ultra: 140 },
  },
  {
    key: 'yards.density',
    label: 'Насыщенность дворов',
    description: 'Сколько всего во дворах: от голых стен до обжитого двора',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 1,
    step: 0.1,
    default: 1,
    presets: { low: 0.4, medium: 0.7, high: 1, ultra: 1 },
  },
  {
    key: 'yards.shadows',
    label: 'Тени мелочей во дворах',
    description: 'Козырьки, велосипеды и качели отбрасывают тени',
    category: CATEGORY,
    type: 'bool',
    default: true,
    presets: { low: false, medium: false, high: true, ultra: true },
  },
];

const FILL_INTERVAL = 0.3;
const FILL_MOVE = 3;
/** The bulbs over the doors as sources of the lamp light: weaker and warmer than the floods of the lamp system [E]. */
const BULB = Object.freeze({ color: 0xffc98a, intensity: 26, radius: 7, reach: 60 });

export default {
  id: 'yards',
  deps: ['tiles'],
  after: ['landmarks'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    const tiles = ctx.world.tiles;
    for (const s of SETTINGS) settings.define(s);
    this._ctx = ctx;
    this.T = ctx.city.tileSize;
    this.root = new Group();
    this.root.name = 'yards';
    // no yard looks on the water
    this.root.userData.noWaterReflection = true;
    ctx.scene.add(this.root);

    await ctx.workers.broadcast('yards.setup', { tileSize: this.T, style: ctx.city.style || {} });
    const models = await ctx.workers.call('yards.models', {});

    this.U = makeUniforms(ctx.env.uniforms);
    this.materials = { model: makeModelMaterial(this.U), stain: makeStainMaterial(this.U) };
    this.materials.model.name = 'yards';
    this.renderer = new PropRenderer({
      parent: this.root,
      models,
      material: this.materials.model,
      water: this.materials.stain,
      faces: this.materials.model,
      uniforms: this.U,
      defs: YARD_MODELS,
      name: 'yards',
    });
    this.renderer.distance = settings.get('yards.distance');
    this.renderer.setShadows(settings.get('yards.shadows'));

    this._tiles = new Map();
    this._byObj = new Map();
    this._fillT = 0;
    this._last = { x: Infinity, z: Infinity };
    this._dirty = true;
    this._ms = { resolve: 0, fill: 0 };
    this._lightT = 0;
    this._lit = 0;

    const self = this;
    const layer = {
      id: 'yards',
      lods: ['near'],
      async build(tile, lod, env) {
        const density = settings.get('yards.density');
        const prev = tile.objects && tile.objects.get('yards');
        const old = prev && self._byObj.get(prev);
        if (old && old.density === density) return prev;
        if (!tile.bytes || !(density > 0)) return null;
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call('yards.tile', { bytes, i: tile.i, j: tile.j, density }, { transfer: [bytes.buffer], priority: env.priority + 1, signal: env.signal });
        if (!res || !res.models.length) return null;
        const obj = new Object3D();
        obj.name = 'yards-tile';
        self._addTile(obj, tile, res, density);
        return obj;
      },
      dispose(object) {
        self._removeTile(object);
      },
    };
    this._off = tiles.registerLayer(layer);

    this._unsub = events.on('settings:changed', (e) => {
      if (!e || typeof e.key !== 'string' || !e.key.startsWith('yards.')) return;
      if (e.key === 'yards.distance') {
        this.renderer.distance = e.value;
        this._dirty = true;
      } else if (e.key === 'yards.shadows') this.renderer.setShadows(!!e.value);
      else if (e.key === 'yards.density') tiles.registerLayer(layer);
    });

    ctx.world.yards = this.api();
  },

  _addTile(obj, tile, res, density) {
    const T = this.T;
    const e = {
      key: `${tile.i}_${tile.j}`,
      density,
      ox: tile.i * T,
      oz: -tile.j * T,
      cx: (tile.i + 0.5) * T,
      cz: -(tile.j + 0.5) * T,
      inst: res.inst,
      models: res.models,
      faces: res.faces,
      segs: res.segs,
      stats: res.stats,
      mats: null,
      fmats: null,
      byModel: [],
      heads: null,
      bulbs: null,
    };
    this._tiles.set(e.key, e);
    this._byObj.set(obj, e);
    this._dirty = true;
  },

  _removeTile(obj) {
    const e = this._byObj.get(obj);
    if (!e) return;
    this._byObj.delete(obj);
    this._lightsOff(e);
    if (this._tiles.get(e.key) === e) {
      this._tiles.delete(e.key);
      const q = this._ctx.world.tiles && this._ctx.world.tiles.query;
      if (q) q.removeSolids(`yards:${e.key}`);
    }
    this._dirty = true;
  },

  _groundAt(x, z) {
    const G = this._ctx.world.ground;
    const curb = this._ctx.city.curbHeight;
    const y = G ? G.heightAt(x, z, 1.2) : curb;
    return Number.isFinite(y) ? y : curb;
  },

  /** Matrices and solids of a tile once its ground is loaded. */
  _resolve(e) {
    const t0 = performance.now();
    const curb = this._ctx.city.curbHeight;
    const n = e.models.length;
    const mats = new Float32Array(n * 16);
    const lists = YARD_MODELS.map(() => []);
    for (let k = 0; k < n; k++) {
      const r = k * STRIDE;
      const m = e.models[k];
      const wx = e.ox + e.inst[r + I.X];
      const wz = e.oz + e.inst[r + I.Z];
      const g = YARD_MODELS[m].wall ? curb : this._groundAt(wx, wz);
      composeMatrix(mats, k * 16, wx, g + e.inst[r + I.Y], wz, e.inst[r + I.YAW], e.inst[r + I.LEAN], e.inst[r + I.SX], e.inst[r + I.SY], e.inst[r + I.SZ]);
      lists[m].push(k);
      if (m === Y.lamp_round) (e.bulbs || (e.bulbs = [])).push({ k, h: null });
    }
    e.byModel = lists.map((l) => (l.length ? Int32Array.from(l) : null));
    const q = this._ctx.world.tiles.query;
    if (q && e.segs.length) {
      const segs = new Float32Array(e.segs);
      for (let o = 0; o < segs.length; o += 6) {
        const g = this._groundAt(e.ox + (segs[o] + segs[o + 2]) / 2, e.oz + (segs[o + 1] + segs[o + 3]) / 2);
        segs[o + 4] += g;
        segs[o + 5] += g;
      }
      const grid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
      if (grid) q.addSolids(`yards:${e.key}`, e.ox, e.oz, segs, grid, null, null);
    }
    e.mats = mats;
    this._ms.resolve += performance.now() - t0;
    this._dirty = true;
  },

  /** The sources of the bulbs near the camera follow it and the hour. */
  _lights(cam) {
    const LL = this._ctx.world.lampLight;
    if (LL !== this._LL) {
      for (const e of this._tiles.values()) if (e.bulbs) for (const b of e.bulbs) b.h = null;
      this._LL = LL;
    }
    const on = LL && this.root.visible && (this._ctx.env.lampsOn || 0) > 0.3;
    let n = 0;
    for (const e of this._tiles.values()) {
      if (!e.bulbs || !e.mats) continue;
      for (const b of e.bulbs) {
        const o = b.k * 16;
        const x = e.mats[o + 12];
        const z = e.mats[o + 14];
        // a band of ten metres between lighting and dropping, so that a step to and fro redraws nothing
        const d = Math.hypot(x - cam.x, z - cam.z) - (b.h ? 10 : 0);
        const want = on && d < Math.min(BULB.reach, this.renderer.distance);
        if (want && !b.h) {
          const yaw = e.inst[b.k * STRIDE + I.YAW];
          const nx = Math.sin(yaw);
          const nz = Math.cos(yaw);
          const rays = new Uint8Array(RAYS);
          for (let q = 0; q < RAYS; q++) {
            const a = (q / RAYS) * Math.PI * 2;
            const c = Math.sin(a) * nx - Math.cos(a) * nz;
            rays[q] = c > 0.02 ? Math.round(255 * Math.min(1, 0.25 + 1.2 * c)) : 0;
          }
          b.h = LL.addSource({ x: x + nx * 0.4, y: e.mats[o + 13], z: z + nz * 0.4, color: BULB.color, intensity: BULB.intensity, radius: BULB.radius, raw: true, rays });
        } else if (!want && b.h) {
          b.h.remove();
          b.h = null;
        }
        if (b.h) n++;
      }
    }
    this._lit = n;
  },

  _lightsOff(e) {
    if (e.bulbs) for (const b of e.bulbs) if (b.h) b.h.remove();
    e.bulbs = null;
  },

  update(dt, ctx) {
    if (!this.renderer) return;
    const c = this.renderer.counter;
    this._lastFrame = { calls: c.calls, triangles: Math.round(c.triangles) };
    c.calls = 0;
    c.triangles = 0;
    const env = ctx.env;
    this.U.uPropDay.value = Number.isFinite(env.dayOfYear) ? env.dayOfYear : 172;
    const cam = ctx.camera.position;
    const G = ctx.world.ground;
    let budget = 1;
    for (const e of this._tiles.values()) {
      if (e.mats || budget <= 0) continue;
      if (G && typeof G.isLoaded === 'function' && !G.isLoaded(e.cx, e.cz)) {
        e.wait = (e.wait || 0) + dt;
        if (e.wait < 6) continue;
      }
      this._resolve(e);
      budget--;
    }
    this._fillT -= dt;
    const moved = (cam.x - this._last.x) ** 2 + (cam.z - this._last.z) ** 2 > FILL_MOVE * FILL_MOVE;
    if (this._dirty || (this._fillT <= 0 && moved)) {
      const t0 = performance.now();
      this._dirty = false;
      this._fillT = FILL_INTERVAL;
      this._last.x = cam.x;
      this._last.z = cam.z;
      // from the air nothing of it can be made out
      this.root.visible = cam.y < this.renderer.distance + 20 && this.renderer.distance > 0;
      if (this.root.visible) this.renderer.fill(this._tiles.values(), cam);
      this._ms.fill = performance.now() - t0;
    }
    this._lightT -= dt;
    if (this._lightT <= 0) {
      this._lightT = 0.5;
      this._lights(cam);
    }
  },

  api() {
    const self = this;
    return {
      root: this.root,
      /** The nearest instance of a model (by catalogue id, e.g. 'bicycle') to a world point, for tools. */
      find(id, x, z) {
        const m = Y[id];
        if (m === undefined) return null;
        let best = null;
        let bd = Infinity;
        for (const e of self._tiles.values()) {
          const ids = e.mats && e.byModel[m];
          if (!ids) continue;
          for (const k of ids) {
            const o = k * 16;
            const d = (e.mats[o + 12] - x) ** 2 + (e.mats[o + 14] - z) ** 2;
            if (d < bd) {
              bd = d;
              best = { x: e.mats[o + 12], y: e.mats[o + 13], z: e.mats[o + 14], yaw: e.inst[k * STRIDE + I.YAW], d: Math.sqrt(d) };
            }
          }
        }
        return best;
      },
      stats() {
        const counts = {};
        let maxMs = 0;
        for (const e of self._tiles.values()) {
          for (const [k, v] of Object.entries((e.stats && e.stats.counts) || {})) counts[k] = (counts[k] || 0) + v;
          maxMs = Math.max(maxMs, (e.stats && e.stats.ms) || 0);
        }
        const r = self.renderer.stats();
        return {
          tiles: self._tiles.size,
          resolved: [...self._tiles.values()].filter((e) => e.mats).length,
          counts,
          draws: r.draws,
          triangles: r.triangles,
          instances: r.instances,
          bulbs: self._lit,
          workerMaxMs: Math.round(maxMs),
          resolveMs: Math.round(self._ms.resolve),
          fillMs: Math.round(self._ms.fill * 100) / 100,
          lastFrame: self._lastFrame || { calls: 0, triangles: 0 },
        };
      },
    };
  },

  dispose() {
    if (this._off) this._off();
    if (this._unsub) this._unsub();
    const ctx = this._ctx;
    if (ctx) {
      const q = ctx.world.tiles && ctx.world.tiles.query;
      if (q) for (const e of this._tiles.values()) q.removeSolids(`yards:${e.key}`);
      for (const e of this._tiles.values()) this._lightsOff(e);
      if (ctx.world.yards) delete ctx.world.yards;
    }
    if (this.renderer) this.renderer.dispose();
    if (this.materials) for (const m of Object.values(this.materials)) m.dispose();
    if (this.root && this.root.parent) this.root.parent.remove(this.root);
  },
};
