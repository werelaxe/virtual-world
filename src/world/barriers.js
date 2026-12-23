/**
 * System `barriers`: the fences and walls of the map (docs/style/street.md 10.6, architecture.md on the yards):
 * cast-iron garden railings on granite plinths with piers and gates, welded bar fences, chain-link mesh, Soviet
 * PO-2 concrete panels with the diamond relief, profiled-sheet hoardings at building sites, plank fences, lawn
 * hoops, chains on granite posts, brick and rendered walls, granite retaining walls, road guard rails and
 * handrails. Embankment parapets (`wt`) are the embankments system's, hedges the vegetation's.
 *
 * - Layout runs in a worker per tile (barriers/place.js, task src/workers/tasks/barriers.js): the family of
 *   each barrier from its tags and surroundings, then bay by bay with posts or piers, gates cut in.
 * - Drawing: one InstancedMesh per bay or post model (barriers/models.js) with the furniture's lit material;
 *   the fine ironwork (railing bars, lawn hoops, handrails) is real geometry only within the detail distance and
 *   becomes a dithered card beyond it (barriers/cards.js); chain-link fabric is always a card.
 * - Collision: thin solid walls `barriers:<tile key>` in `ctx.world.tiles.query` (lawn hoops and chains stay
 *   passable, as in the city: one steps over them).
 *
 * Settings («Графика»): `barriers.distance`, `barriers.detail`, `barriers.shadows`.
 *
 * `ctx.world.barriers`: `{ root, stats(), find(modelId, x, z) }`.
 */
import { Group, Object3D } from 'three';
import { PropRenderer, composeMatrix } from './props/renderer.js';
import { makeUniforms, makeModelMaterial } from './props/material.js';
import { STRIDE, I } from './props/kinds.js';
import { BARRIER_MODELS, BMODEL } from './barriers/models.js';
import { CARD_PERIOD, cardV, createCards, makeCardMaterial } from './barriers/cards.js';
import { cityGround } from './roads/cityGround.js';
import { buildItemGrid } from './geom/grid.js';

const CATEGORY = 'Графика';

const SETTINGS = [
  {
    key: 'barriers.distance',
    label: 'Дальность оград и стен',
    description: 'До этого расстояния видны ограды садов, заборы и стены дворов',
    category: CATEGORY,
    type: 'range',
    min: 80,
    max: 600,
    step: 20,
    unit: 'м',
    default: 300,
    presets: { low: 120, medium: 200, high: 300, ultra: 500 },
  },
  {
    key: 'barriers.detail',
    label: 'Дальность подробных решёток',
    description: 'Ближе этого расстояния прутья решёток и ограждений газонов — настоящая геометрия, дальше — рисунок',
    category: CATEGORY,
    type: 'range',
    min: 10,
    max: 120,
    step: 5,
    unit: 'м',
    default: 50,
    presets: { low: 20, medium: 35, high: 50, ultra: 80 },
  },
  {
    key: 'barriers.shadows',
    label: 'Тени оград и стен',
    description: 'Стены, заборы и решётки отбрасывают тени',
    category: CATEGORY,
    type: 'bool',
    default: true,
    presets: { low: false, medium: false, high: true, ultra: true },
  },
];

const FILL_INTERVAL = 0.3;
const FILL_MOVE = 4;

export default {
  id: 'barriers',
  deps: ['tiles'],
  after: ['landmarks'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    const tiles = ctx.world.tiles;
    for (const s of SETTINGS) settings.define(s);
    this._ctx = ctx;
    const T = ctx.city.tileSize;
    this.T = T;
    this.root = new Group();
    this.root.name = 'barriers';
    // the water reflection keeps the walls and hoardings and leaves out the railings, hoops and chains (thin,
    // low, and mostly away from the water: the embankment railings are the railing set's)
    this.root.userData.reflectionCull = (x, z, distance, hide) => this.renderer && this.renderer.hideSmall(hide);
    ctx.scene.add(this.root);

    const ground = cityGround(ctx.city.id).ground;
    await ctx.workers.broadcast('barriers.setup', {
      tileSize: T,
      curbHeight: ctx.city.curbHeight,
      waterLevel: ctx.city.waterLevel,
      special: ground ? { parade: ground.parade || [], plazas: ground.plazas || [] } : null,
    });
    const models = await ctx.workers.call('barriers.models', {});

    this.U = makeUniforms(ctx.env.uniforms);
    this.cards = createCards();
    this.materials = {
      model: makeModelMaterial(this.U),
      cards: makeCardMaterial(this.U, this.cards.texture),
    };
    this.materials.model.name = 'barriers';
    this.renderer = new PropRenderer({
      parent: this.root,
      models,
      material: this.materials.model,
      water: this.materials.model,
      faces: this.materials.cards,
      uniforms: this.U,
      defs: BARRIER_MODELS,
      faceReach: () => 1,
      name: 'barriers',
    });
    this.renderer.facePool.reach = 1;
    this._applyDistances();
    this.renderer.setShadows(settings.get('barriers.shadows'));

    this._tiles = new Map();
    this._byObj = new Map();
    this._fillT = 0;
    this._last = { x: Infinity, z: Infinity };
    this._dirty = true;
    this._ms = { worker: 0, resolve: 0, fill: 0 };

    const self = this;
    const layer = {
      id: 'barriers',
      lods: ['near'],
      async build(tile, lod, env) {
        const prev = tile.objects && tile.objects.get('barriers');
        if (prev && self._byObj.has(prev)) return prev;
        if (!tile.bytes) return null;
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call('barriers.tile', { bytes, i: tile.i, j: tile.j }, { transfer: [bytes.buffer], priority: env.priority + 1, signal: env.signal });
        if (!res) return null;
        const obj = new Object3D();
        obj.name = 'barriers-tile';
        self._addTile(obj, tile, res);
        return obj;
      },
      dispose(object) {
        self._removeTile(object);
      },
    };
    this._off = tiles.registerLayer(layer);

    this._unsub = events.on('settings:changed', (e) => {
      if (!e || typeof e.key !== 'string' || !e.key.startsWith('barriers.')) return;
      if (e.key === 'barriers.distance' || e.key === 'barriers.detail') {
        this._applyDistances();
        this._dirty = true;
      } else if (e.key === 'barriers.shadows') this.renderer.setShadows(!!e.value);
    });

    ctx.world.barriers = this.api();
  },

  /** Draw distance, and the share of it within which the fine ironwork is geometry. */
  _applyDistances() {
    const s = this._ctx.settings;
    const D = Math.max(40, s.get('barriers.distance') || 300);
    const detail = Math.max(5, Math.min(D, s.get('barriers.detail') || 50));
    const r = this.renderer;
    r.distance = D;
    // cards of the ironwork start a little inside the detail distance, so they cover the geometry's fade band
    r.faceNear = detail * 0.85;
    for (const p of r.pools) p.reach = p.def.detail ? detail / D : 1;
  },

  _addTile(obj, tile, res) {
    const T = this.T;
    const nf = res.faces.length / STRIDE;
    const e = {
      key: `${tile.i}_${tile.j}`,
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
      fuv: new Float32Array(nf * 4),
      byModel: [],
      heads: null,
    };
    this._ms.worker += res.stats.ms || 0;
    this._tiles.set(e.key, e);
    this._byObj.set(obj, e);
    this._dirty = true;
  },

  _removeTile(obj) {
    const e = this._byObj.get(obj);
    if (!e) return;
    this._byObj.delete(obj);
    if (this._tiles.get(e.key) === e) this._tiles.delete(e.key);
    const q = this._ctx.world.tiles && this._ctx.world.tiles.query;
    if (q) q.removeSolids(`barriers:${e.key}`);
    this._dirty = true;
  },

  /** World height of the ground under a point (decks of bridges included, roofs not). */
  _groundAt(x, z) {
    const G = this._ctx.world.ground;
    const curb = this._ctx.city.curbHeight;
    if (!G) return curb;
    // on the leaf of a drawbridge that happens to be up: where the deck lies when it is down (the leaf carries them)
    const draw = this._ctx.world.bridges && this._ctx.world.bridges.draw;
    const rest = draw && typeof draw.restAt === 'function' ? draw.restAt(x, z) : null;
    if (rest !== null) return rest;
    const s = G.surfaceAt(x, z, 9);
    if (s && s.type === 'deck') return s.y;
    const y = G.heightAt(x, z, 1.2);
    return Number.isFinite(y) ? y : curb;
  },

  /** Matrices and solids of a tile once its ground is loaded. */
  _resolve(e) {
    const t0 = performance.now();
    const n = e.models.length;
    const mats = new Float32Array(n * 16);
    const lists = BARRIER_MODELS.map(() => []);
    for (let k = 0; k < n; k++) {
      const r = k * STRIDE;
      const m = e.models[k];
      const def = BARRIER_MODELS[m];
      const yaw = e.inst[r + I.YAW];
      const sx = e.inst[r + I.SX];
      let wx = e.ox + e.inst[r + I.X];
      let wz = e.oz + e.inst[r + I.Z];
      // a bay stands on the ground under its middle
      let gx = wx;
      let gz = wz;
      if (def.len) {
        const half = (def.len * sx) / 2;
        gx += Math.cos(yaw) * half;
        gz -= Math.sin(yaw) * half;
      }
      const g = this._groundAt(gx, gz);
      composeMatrix(mats, k * 16, wx, g + e.inst[r + I.Y], wz, yaw, 0, sx, e.inst[r + I.SY], e.inst[r + I.SZ]);
      lists[m].push(k);
    }
    e.byModel = lists.map((l) => (l.length ? Int32Array.from(l) : null));
    const nf = e.faces.length / STRIDE;
    const fm = new Float32Array(nf * 16);
    for (let k = 0; k < nf; k++) {
      const r = k * STRIDE;
      const wx = e.ox + e.faces[r + I.X];
      const wz = e.oz + e.faces[r + I.Z];
      const g = this._groundAt(wx, wz);
      const w = e.faces[r + I.SX];
      composeMatrix(fm, k * 16, wx, g + e.faces[r + I.Y], wz, e.faces[r + I.YAW], 0, w, e.faces[r + I.SY], 1);
      const id = e.faces[r + 8] | 0;
      const [v0, v1] = cardV(id);
      const u1 = Math.max(0.25, Math.round((w / CARD_PERIOD[id]) * 4) / 4);
      e.fuv[k * 4] = 0;
      e.fuv[k * 4 + 1] = v0;
      e.fuv[k * 4 + 2] = u1;
      e.fuv[k * 4 + 3] = v1;
    }
    const q = this._ctx.world.tiles.query;
    if (q && e.segs.length) {
      const segs = new Float32Array(e.segs);
      for (let o = 0; o < segs.length; o += 6) {
        const g = this._groundAt(e.ox + (segs[o] + segs[o + 2]) / 2, e.oz + (segs[o + 1] + segs[o + 3]) / 2);
        segs[o + 4] += g;
        segs[o + 5] += g;
      }
      const grid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
      if (grid) q.addSolids(`barriers:${e.key}`, e.ox, e.oz, segs, grid, null, null);
    }
    e.mats = mats;
    e.fmats = fm;
    this._ms.resolve += performance.now() - t0;
    this._dirty = true;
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
    let budget = 2;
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
      this.renderer.fill(this._tiles.values(), cam);
      this._ms.fill = performance.now() - t0;
    }
  },

  api() {
    const self = this;
    return {
      root: this.root,
      /**
       * The nearest drawn instance of a model (by catalogue id, e.g. 'po2') to a world point, for tools.
       * @param {(x: number, y: number, z: number, yaw: number) => boolean} [accept] skip the instances it rejects
       * @returns {{x: number, y: number, z: number, yaw: number, d: number}|null}
       */
      find(id, x, z, accept) {
        const m = BMODEL[id];
        if (m === undefined) return null;
        let best = null;
        let bd = Infinity;
        for (const e of self._tiles.values()) {
          const ids = e.mats && e.byModel[m];
          if (!ids) continue;
          for (const k of ids) {
            const o = k * 16;
            const d = (e.mats[o + 12] - x) ** 2 + (e.mats[o + 14] - z) ** 2;
            if (d < bd && (!accept || accept(e.mats[o + 12], e.mats[o + 13], e.mats[o + 14], e.inst[k * STRIDE + I.YAW]))) {
              bd = d;
              best = { x: e.mats[o + 12], y: e.mats[o + 13], z: e.mats[o + 14], yaw: e.inst[k * STRIDE + I.YAW], d: Math.sqrt(d) };
            }
          }
        }
        return best;
      },
      stats() {
        const counts = {};
        let workerMs = 0;
        let maxMs = 0;
        let metres = 0;
        for (const e of self._tiles.values()) {
          for (const [k, v] of Object.entries((e.stats && e.stats.counts) || {})) counts[k] = (counts[k] || 0) + v;
          workerMs += (e.stats && e.stats.ms) || 0;
          maxMs = Math.max(maxMs, (e.stats && e.stats.ms) || 0);
          metres += (e.stats && e.stats.metres) || 0;
        }
        const r = self.renderer.stats();
        return {
          tiles: self._tiles.size,
          resolved: [...self._tiles.values()].filter((e) => e.mats).length,
          counts,
          metres,
          draws: r.draws,
          triangles: r.triangles,
          instances: r.instances,
          perModel: r.per,
          workerMs: Math.round(workerMs),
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
      if (q) for (const e of this._tiles.values()) q.removeSolids(`barriers:${e.key}`);
      if (ctx.world.barriers) delete ctx.world.barriers;
    }
    if (this.renderer) this.renderer.dispose();
    if (this.cards) this.cards.texture.dispose();
    if (this.materials) for (const m of Object.values(this.materials)) m.dispose();
    if (this.root && this.root.parent) this.root.parent.remove(this.root);
  },
};
