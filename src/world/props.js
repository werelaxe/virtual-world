/**
 * System `props`: the street furniture — everything that stands on the pavement except lamps and trees
 * (docs/style/street.md §10): traffic signals (posts, masts and arms, vehicle and pedestrian heads, controller
 * cabinets), road signs (5.19 at the crossings, the signs along the streets by tier), stops (shelters, stop signs
 * with the routes, names), benches, bins and urns, bollards, wheel guards at the carriage arches, hydrant
 * covers, post boxes, flagpoles with flags in the wind, advertising pillars, billboards, street clocks showing
 * the simulated time, fountains with water in season, memorials and artworks (pedestals, figures, busts,
 * steles, obelisks, boulders), bicycle racks, planters, concrete blocks, lift gates, the underpass stairs of the
 * metro entrances that stand free of the houses, and the containers of the yards (in place of the ones the animals
 * system draws). Fences, walls and gates are the `barriers` system's (barriers.js).
 *
 * - Placement runs in a worker per tile (props/place.js, task src/workers/tasks/props.js); mapped props are
 *   drawn where the map puts them, the rest (heads, signs, stop furniture, wheel guards) follows the style bible.
 * - Drawing: one InstancedMesh per model of the catalogue (props/models.js) with one shared lit material, plus
 *   one for the water and one for the faces of the atlas (props/atlas.js). Only the instances within the draw
 *   distance (per model a share of it) are in the pools.
 * - Collision: solid sets `props:<tile key>` (and `props:bins`) in `ctx.world.tiles.query`.
 * - Signals: `ctx.world.signals` (below) gives nav the heads; nav sets their states (no cycle runs here).
 *
 * Settings («Графика»): `props.distance`, `props.density`, `props.shadows`.
 *
 * `ctx.world.props`:
 * ```js
 * P.drawsBins                          // true: the yard containers are drawn here (animals.js stops drawing them)
 * P.benches(x, z, r, out)              // seats near a world point: out gets {x, y, z, yaw, length, fx, fz};
 *                                      //   returns the count. yaw turns the model's front (+z) to (sin yaw, cos yaw)
 *                                      //   in world x/z; (fx, fz) is that facing; y the world height of the seat
 * P.stats()                            // counts, draw calls, triangles, timings
 * ```
 * `ctx.world.signals`:
 * ```js
 * S.heads                              // every loaded head: stable objects {id, x, z, d, ped, kind, state, left}
 * S.near(x, z, r)                      // the heads within r (a reused array)
 * S.setState(id, state, secondsLeft, name)  // LIGHT (vehicle) or WALK (pedestrian) codes of nav/const.js
 * S.get(id)                            // a head by id
 * ```
 */
import { Group, Object3D } from 'three';
import { PropRenderer, composeMatrix } from './props/renderer.js';
import { makeUniforms, multisampled, makeModelMaterial, makeWaterMaterial, makeFaceMaterial } from './props/material.js';
import { createAtlas, cellUv, drawName, drawRoutes } from './props/atlas.js';
import { MODEL, MODELS } from './props/models.js';
import { STRIDE, I, TEXT_BASE, HEAD_STRIDE, HEAD, SEAT_STRIDE } from './props/kinds.js';
import { cityGround } from './roads/cityGround.js';
import { cityGardens } from './vegetation/gardens.js';
import { buildItemGrid } from './geom/grid.js';
import { layoutBins, CONTAINER_COLOURS } from '../sim/animals/bins.js';
import { tintOf } from './props/place.js';

const CATEGORY = 'Графика';

const SETTINGS = [
  {
    key: 'props.distance',
    label: 'Дальность уличной мебели',
    description: 'До этого расстояния видны светофоры, знаки, скамейки, урны, остановки, памятники',
    category: CATEGORY,
    type: 'range',
    min: 60,
    max: 400,
    step: 10,
    unit: 'м',
    default: 180,
    presets: { low: 80, medium: 120, high: 180, ultra: 280 },
  },
  {
    key: 'props.density',
    label: 'Густота дорожных знаков',
    description: 'Доля знаков вдоль улиц, урн у садовых скамеек и шкафов светофоров (нанесённое на карту видно всегда)',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 1,
    step: 0.1,
    default: 1,
    presets: { low: 0.4, medium: 0.7, high: 1, ultra: 1 },
  },
  {
    key: 'props.shadows',
    label: 'Тени уличной мебели',
    description: 'Светофоры, остановки, памятники и скамейки отбрасывают тени',
    category: CATEGORY,
    type: 'bool',
    default: true,
    presets: { low: false, medium: false, high: true, ultra: true },
  },
];

const FILL_INTERVAL = 0.25;
const FILL_MOVE = 3;
const BIN_TINTS = CONTAINER_COLOURS.map((c) => tintOf(c.body));

export default {
  id: 'props',
  deps: ['tiles'],
  after: ['landmarks', 'nav', 'animals'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    const tiles = ctx.world.tiles;
    for (const s of SETTINGS) settings.define(s);
    this._ctx = ctx;
    const T = ctx.city.tileSize;
    this.T = T;
    this.root = new Group();
    this.root.name = 'props';
    // the water reflection draws only the tall furniture (masts, clock posts, shelters): the small things on the
    // pavement would cost a draw call per model for a few rippled pixels behind the mirrored parapet
    this.root.userData.reflectionCull = (x, z, distance, hide) => this.renderer && this.renderer.hideSmall(hide);
    ctx.scene.add(this.root);

    const lm = ctx.world.landmarks;
    const zones = lm && Array.isArray(lm.zones) ? lm.zones.map((z) => ({ e: z.e, n: z.n, r: z.r, props: z.props })) : [];
    const ground = cityGround(ctx.city.id).ground;
    await ctx.workers.broadcast('props.setup', {
      tileSize: T,
      special: ground ? { parade: ground.parade || [], plazas: ground.plazas || [], sofas: cityGardens(ctx.city.id).gardens.filter((g) => g.sofa).map((g) => g.ring) } : null,
      zones,
      style: ctx.city.style || {},
      density: settings.get('props.density'),
    });
    const models = await ctx.workers.call('props.models', {});

    this.U = makeUniforms(ctx.env.uniforms);
    this.atlas = createAtlas();
    this.materials = {
      model: makeModelMaterial(this.U),
      water: makeWaterMaterial(this.U),
      faces: makeFaceMaterial(this.U, this.atlas.texture),
    };
    this.renderer = new PropRenderer({ parent: this.root, models, material: this.materials.model, water: this.materials.water, faces: this.materials.faces, uniforms: this.U });
    this.renderer.distance = settings.get('props.distance');
    this.renderer.setShadows(settings.get('props.shadows'));

    /** @type {Map<string, Object>} tile entries by key */
    this._tiles = new Map();
    this._byObj = new Map();
    /** @type {Map<number, Object>} heads by id */
    this._heads = new Map();
    this._headList = [];
    this._near = [];
    this._nextHead = 1;
    this._fillT = 0;
    this._last = { x: Infinity, z: Infinity };
    this._dirty = true;
    this._ms = { worker: 0, resolve: 0, fill: 0 };
    this._binSpots = new Map();
    /** Containers laid out so far: each keeps the seed of its number while others are forgotten. */
    this._binCount = 0;
    this._bins = null;
    this._binT = 0;

    const self = this;
    const layer = {
      id: 'props',
      lods: ['near'],
      async build(tile, lod, env) {
        const prev = tile.objects && tile.objects.get('props');
        if (prev && self._byObj.has(prev)) return prev;
        if (!tile.bytes) return null;
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call(
          'props.tile',
          { bytes, i: tile.i, j: tile.j, density: settings.get('props.density') },
          { transfer: [bytes.buffer], priority: env.priority + 1, signal: env.signal },
        );
        if (!res) return null;
        const obj = new Object3D();
        obj.name = 'props-tile';
        self._addTile(obj, tile, res);
        return obj;
      },
      dispose(object) {
        self._removeTile(object);
      },
    };
    this._layer = layer;
    this._off = tiles.registerLayer(layer);

    this._unsub = events.on('settings:changed', (e) => {
      if (!e || typeof e.key !== 'string' || !e.key.startsWith('props.')) return;
      if (e.key === 'props.distance') {
        this.renderer.distance = e.value;
        this._dirty = true;
      } else if (e.key === 'props.shadows') this.renderer.setShadows(!!e.value);
      else if (e.key === 'props.density') {
        ctx.workers.broadcast('props.setup', { density: e.value }).then(() => tiles.registerLayer(layer));
      }
    });

    ctx.world.props = this.api();
    ctx.world.signals = this.signalsApi();
  },

  /* ------------------------------------------------------------------------------------------ tiles */

  _addTile(obj, tile, res) {
    const T = this.T;
    const e = {
      key: `${tile.i}_${tile.j}`,
      i: tile.i,
      j: tile.j,
      ox: tile.i * T,
      oz: -tile.j * T,
      cx: (tile.i + 0.5) * T,
      cz: -(tile.j + 0.5) * T,
      inst: res.inst,
      models: res.models,
      faces: res.faces,
      headsRaw: res.heads,
      seatsRaw: res.seats,
      segs: res.segs,
      stops: res.stops || [],
      stats: res.stats,
      mats: null,
      fmats: null,
      fuv: new Float32Array((res.faces.length / STRIDE) * 4),
      byModel: [],
      heads: new Map(),
      seats: null,
      textT: -1,
    };
    this._ms.worker += res.stats.ms || 0;
    // heads exist from the start: nav may bind them before the heights are known
    const H = res.heads;
    for (let o = 0; o + HEAD_STRIDE <= H.length; o += HEAD_STRIDE) {
      const k = H[o];
      const h = {
        id: this._nextHead++,
        x: e.ox + H[o + 1],
        z: e.oz + H[o + 2],
        d: H[o + 3],
        ped: H[o + 4] === HEAD.PED,
        kind: H[o + 4] === HEAD.PED ? 'ped' : 'vehicle',
        state: 0,
        left: 0,
        name: 'off',
        tile: e,
        k,
        slotMesh: null,
        slot: -1,
        gen: -1,
      };
      e.heads.set(k, h);
      this._heads.set(h.id, h);
    }
    this._headList = [...this._heads.values()];
    this._tiles.set(e.key, e);
    this._byObj.set(obj, e);
    this._dirty = true;
  },

  _removeTile(obj) {
    const e = this._byObj.get(obj);
    if (!e) return;
    this._byObj.delete(obj);
    if (this._tiles.get(e.key) === e) this._tiles.delete(e.key);
    for (const h of e.heads.values()) this._heads.delete(h.id);
    this._headList = [...this._heads.values()];
    const q = this._ctx.world.tiles && this._ctx.world.tiles.query;
    if (q) q.removeSolids(`props:${e.key}`);
    this._dirty = true;
  },

  /** World height of the ground under a point (decks of bridges included, roofs not). */
  _groundAt(x, z) {
    const G = this._ctx.world.ground;
    const curb = this._ctx.city.curbHeight;
    if (!G) return curb;
    const s = G.surfaceAt(x, z, 9);
    if (s && s.type === 'deck') return s.y;
    const y = G.heightAt(x, z, 1.2);
    return Number.isFinite(y) ? y : curb;
  },

  /** Heights, matrices, seats and solids of a tile once its ground is loaded. */
  _resolve(e) {
    const t0 = performance.now();
    const n = e.models.length;
    const mats = new Float32Array(n * 16);
    const ys = new Float32Array(n);
    const lists = MODELS.map(() => []);
    for (let k = 0; k < n; k++) {
      const r = k * STRIDE;
      const wx = e.ox + e.inst[r + I.X];
      const wz = e.oz + e.inst[r + I.Z];
      const g = this._groundAt(wx, wz);
      ys[k] = g;
      composeMatrix(mats, k * 16, wx, g + e.inst[r + I.Y], wz, e.inst[r + I.YAW], e.inst[r + I.LEAN], e.inst[r + I.SX], e.inst[r + I.SY], e.inst[r + I.SZ]);
      lists[e.models[k]].push(k);
    }
    e.byModel = lists.map((l) => (l.length ? Int32Array.from(l) : null));
    const nf = e.faces.length / STRIDE;
    const fm = new Float32Array(nf * 16);
    for (let k = 0; k < nf; k++) {
      const r = k * STRIDE;
      const wx = e.ox + e.faces[r + I.X];
      const wz = e.oz + e.faces[r + I.Z];
      const g = this._groundAt(wx, wz);
      composeMatrix(fm, k * 16, wx, g + e.faces[r + I.Y], wz, e.faces[r + I.YAW], e.faces[r + I.LEAN], e.faces[r + I.SX], e.faces[r + I.SY], 1);
      const id = e.faces[r + 8];
      if (id < TEXT_BASE) e.fuv.set(cellUv(id), k * 4);
    }
    // seats in world space
    const S = e.seatsRaw;
    const seats = new Float32Array(S.length);
    for (let o = 0; o + SEAT_STRIDE <= S.length; o += SEAT_STRIDE) {
      const wx = e.ox + S[o];
      const wz = e.oz + S[o + 2];
      seats[o] = wx;
      seats[o + 1] = this._groundAt(wx, wz) + S[o + 1];
      seats[o + 2] = wz;
      seats[o + 3] = S[o + 3];
      seats[o + 4] = S[o + 4];
    }
    e.seats = seats;
    // solids: lift each obstacle onto its ground
    const q = this._ctx.world.tiles.query;
    if (q && e.segs.length) {
      const segs = new Float32Array(e.segs);
      for (let o = 0; o < segs.length; o += 6) {
        const g = this._groundAt(e.ox + (segs[o] + segs[o + 2]) / 2, e.oz + (segs[o + 1] + segs[o + 3]) / 2);
        segs[o + 4] += g;
        segs[o + 5] += g;
      }
      const grid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
      if (grid) q.addSolids(`props:${e.key}`, e.ox, e.oz, segs, grid, null, null);
    }
    e.mats = mats;
    e.fmats = fm;
    this._ms.resolve += performance.now() - t0;
    this._dirty = true;
  },

  /* ------------------------------------------------------------------------------- stop texts */

  _routesAt(x, z, d, type) {
    const nav = this._ctx.world.nav;
    const t = nav && nav.transit;
    if (!t || typeof t.stopsNear !== 'function') return null;
    const buf = this._stopBuf || (this._stopBuf = new Int32Array(256));
    const n = t.stopsNear(x, z, 40, buf);
    const fx = Math.sin((d * Math.PI) / 180);
    const fz = -Math.cos((d * Math.PI) / 180);
    const p = this._samp || (this._samp = { x: 0, y: 0, z: 0, hx: 0, hz: 0 });
    const refs = new Set();
    let name = '';
    for (let q = 0; q < n; q++) {
      const k = buf[q];
      const r = t.routes[t.stopRoute[k]];
      if (!r) continue;
      const tram = r.type === 'tram';
      if (tram !== (type === 'tram')) continue;
      try {
        if (typeof t.sample === 'function' && t.stopRun && t.stopAlong) {
          t.sample(r, t.stopRun[k], t.stopAlong[k], 0, p);
          if (p.hx * fx + p.hz * fz < 0.2) continue;
        }
      } catch (err) {
        /* keep it */
      }
      const ref = r.ref ? String(r.ref) : '';
      if (ref) refs.add(r.type === 'trolleybus' ? `т${ref}` : ref);
      if (!name && typeof t.stopNameOf === 'function') name = t.stopNameOf(k);
    }
    const list = [...refs].sort((a, b) => (parseInt(a.replace(/\D/g, ''), 10) || 0) - (parseInt(b.replace(/\D/g, ''), 10) || 0));
    return { refs: list, name };
  },

  _updateTexts(cam) {
    const A = this.atlas;
    const slots = A.slots;
    slots.frame++;
    const R = this.renderer.distance * 0.8;
    const near = [];
    for (const e of this._tiles.values()) {
      if (!e.fmats || !e.stops.length) continue;
      for (const s of e.stops) {
        const wx = e.ox + s.x;
        const wz = e.oz + s.z;
        const d2 = (wx - cam.x) ** 2 + (wz - cam.z) ** 2;
        if (d2 < R * R) near.push([d2, e, s, wx, wz]);
        else {
          // out of range: forget the slot (the uv is dropped, so the face is not drawn)
          if (s.nameFace >= 0) e.fuv.fill(0, s.nameFace * 4, s.nameFace * 4 + 4);
          for (const f of s.routeFaces) e.fuv.fill(0, f * 4, f * 4 + 4);
        }
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    const g = A.g;
    for (const [, e, s, wx, wz] of near) {
      if (!s.info) {
        const info = this._routesAt(wx, wz, s.d, s.t);
        if (info) s.info = info;
      }
      const info = s.info || { refs: [], name: '' };
      const name = s.name || info.name || 'Остановка';
      if (s.nameFace >= 0) {
        const w = e.faces[s.nameFace * STRIDE + I.SX];
        const kind = w > 2 ? 'band' : 'small';
        const slot = slots.get(kind, name, (gg, x, y, ww, hh) => drawName(gg, x, y, ww, hh, name), g);
        if (slot) e.fuv.set(slots.uv(kind, slot.k), s.nameFace * 4);
      }
      if (s.routeFaces.length) {
        const key = `${s.t}:${info.refs.join(',')}`;
        const slot = slots.get('plate', key, (gg, x, y, ww, hh) => drawRoutes(gg, x, y, ww, hh, info.refs, s.t), g);
        for (const f of s.routeFaces) if (slot) e.fuv.set(slots.uv('plate', slot.k), f * 4);
      }
    }
    if (slots.dirty) {
      slots.dirty = false;
      A.texture.needsUpdate = true;
    }
  },

  /* ------------------------------------------------------------------------------- yard bins */

  _updateBins(cam) {
    const animals = this._ctx.world.animals;
    if (!animals || typeof animals.bins !== 'function') return;
    const range = Math.max(80, this.renderer.distance);
    let spots;
    try {
      spots = animals.bins(cam.x, cam.z, range);
    } catch (err) {
      return;
    }
    let added = false;
    const ctx = this._ctx;
    const free = (x, z) => {
      const w = ctx.world.water;
      if (w && typeof w.isWater === 'function' && w.isWater(x, z)) return false;
      const c = ctx.world.collision;
      if (c && typeof c.blocked === 'function') {
        try {
          return !c.blocked(x, z, 0.5, this._groundAt(x, z) + 0.3, 0.3);
        } catch (err) {
          return true;
        }
      }
      return true;
    };
    for (const s of spots) {
      const key = `${Math.round(s.x * 10)}:${Math.round(s.z * 10)}`;
      if (this._binSpots.has(key)) continue;
      const out = [];
      layoutBins(s.x, s.z, s.yaw, free, (x, z) => this._groundAt(x, z), out);
      this._binSpots.set(key, { x: s.x, z: s.z, out, first: this._binCount });
      this._binCount += out.length / 5;
      added = true;
    }
    if (!added && this._bins) return;
    // one record set for the containers around (kept while they are, so a spot never moves); the yards far behind are
    // forgotten, or the set would grow, and with it the work at every new yard, for as long as one walks
    const keep = range * 2 + 100;
    for (const [key, b] of this._binSpots) if (Math.hypot(b.x - cam.x, b.z - cam.z) > keep) this._binSpots.delete(key);
    const recs = [];
    const seeds = [];
    for (const { out, first } of this._binSpots.values()) {
      for (let k = 0; k < out.length; k += 5) {
        recs.push(out[k], out[k + 1], out[k + 2], out[k + 3], out[k + 4]);
        seeds.push(((first + k / 5) * 0.618) % 1);
      }
    }
    const n = recs.length / 5;
    const e = this._bins || { key: 'bins', cx: 0, cz: 0, byModel: [], heads: null, faces: new Float32Array(0), fmats: null };
    e.inst = new Float32Array(n * STRIDE);
    e.models = new Uint16Array(n).fill(MODEL.container);
    e.mats = new Float32Array(n * 16);
    const segs = [];
    for (let k = 0; k < n; k++) {
      const [x, y, z, yaw, col] = recs.slice(k * 5, k * 5 + 5);
      const Y = Math.PI - yaw;
      e.inst[k * STRIDE + I.TINT] = BIN_TINTS[col | 0] || 0;
      e.inst[k * STRIDE + I.SEED] = seeds[k];
      composeMatrix(e.mats, k * 16, x, y, z, Y, 0, 1, 1, 1);
      // a closed box: corners in a ring with a negative signed area
      const c = Math.cos(Y);
      const s = Math.sin(Y);
      const P = [
        [-0.68, -0.55],
        [-0.68, 0.55],
        [0.68, 0.55],
        [0.68, -0.55],
      ].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]);
      for (let q = 0; q < 4; q++) segs.push(P[q][0], P[q][1], P[(q + 1) % 4][0], P[(q + 1) % 4][1], y, y + 1.3);
    }
    const ids = [];
    for (let k = 0; k < n; k++) ids.push(k);
    e.byModel = MODELS.map((m, k) => (k === MODEL.container && n ? Int32Array.from(ids) : null));
    e.cx = cam.x;
    e.cz = cam.z;
    this._bins = e;
    const q = ctx.world.tiles.query;
    if (q) {
      q.removeSolids('props:bins');
      if (segs.length) {
        const arr = new Float32Array(segs);
        const grid = buildItemGrid(arr, arr.length / 6, 6, 0, 1, 2, 2, 8);
        if (grid) q.addSolids('props:bins', 0, 0, arr, grid, null, null);
      }
    }
    this._dirty = true;
  },

  /* ---------------------------------------------------------------------------------- frame */

  update(dt, ctx) {
    if (!this.renderer) return;
    const c = this.renderer.counter;
    this._lastFrame = { calls: c.calls, triangles: Math.round(c.triangles) };
    c.calls = 0;
    c.triangles = 0;
    const env = ctx.env;
    this.U.uPropClock.value = Number.isFinite(env.time) ? env.time : 12;
    this.U.uPropDay.value = Number.isFinite(env.dayOfYear) ? env.dayOfYear : 172;
    this.U.uPropMsaa.value = multisampled(ctx) ? 1 : 0;
    const cam = ctx.camera.position;
    const G = ctx.world.ground;
    // resolve the heights of up to two tiles a frame, once their ground is in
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
    this._binT -= dt;
    if (this._binT <= 0) {
      this._binT = 2;
      this._updateBins(cam);
    }
    this._fillT -= dt;
    const moved = (cam.x - this._last.x) ** 2 + (cam.z - this._last.z) ** 2 > FILL_MOVE * FILL_MOVE;
    if (this._dirty || (this._fillT <= 0 && moved)) {
      const t0 = performance.now();
      this._dirty = false;
      this._fillT = FILL_INTERVAL;
      this._last.x = cam.x;
      this._last.z = cam.z;
      this._updateTexts(cam);
      const list = [...this._tiles.values()];
      if (this._bins) list.push(this._bins);
      this.renderer.fill(list, cam);
      this._ms.fill = performance.now() - t0;
    }
  },

  /* ------------------------------------------------------------------------------------ APIs */

  api() {
    const self = this;
    return {
      root: this.root,
      drawsBins: true,
      /**
       * Seats near a world point.
       * @param {number} x @param {number} z @param {number} r
       * @param {Array<Object>} [out]
       * @returns {number} count
       */
      benches(x, z, r, out = []) {
        let n = 0;
        const r2 = r * r;
        const reach = r + 180;
        for (const e of self._tiles.values()) {
          if (!e.seats) continue;
          if ((e.cx - x) ** 2 + (e.cz - z) ** 2 > reach * reach) continue;
          const S = e.seats;
          for (let o = 0; o + SEAT_STRIDE <= S.length; o += SEAT_STRIDE) {
            const dx = S[o] - x;
            const dz = S[o + 2] - z;
            if (dx * dx + dz * dz > r2) continue;
            const yaw = S[o + 3];
            let s = out[n];
            if (!s || typeof s !== 'object') s = out[n] = {};
            s.x = S[o];
            s.y = S[o + 1];
            s.z = S[o + 2];
            s.yaw = yaw;
            s.length = S[o + 4];
            s.fx = Math.sin(yaw);
            s.fz = Math.cos(yaw);
            n++;
          }
        }
        out.length = n;
        return n;
      },
      /**
       * The nearest drawn instance of a model (by catalogue id, e.g. 'bench_bn1') to a world point, for tools.
       * @param {(x: number, y: number, z: number, yaw: number) => boolean} [accept] skip the instances it rejects
       * @returns {{x: number, y: number, z: number, yaw: number, d: number}|null}
       */
      find(id, x, z, accept) {
        const m = MODEL[id];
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
        for (const e of self._tiles.values()) {
          for (const [k, v] of Object.entries((e.stats && e.stats.counts) || {})) counts[k] = (counts[k] || 0) + v;
          workerMs += (e.stats && e.stats.ms) || 0;
          maxMs = Math.max(maxMs, (e.stats && e.stats.ms) || 0);
        }
        const r = self.renderer.stats();
        return {
          tiles: self._tiles.size,
          resolved: [...self._tiles.values()].filter((e) => e.mats).length,
          heads: self._heads.size,
          containers: self._bins ? self._bins.models.length : 0,
          counts,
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

  signalsApi() {
    const self = this;
    return {
      get heads() {
        return self._headList;
      },
      near(x, z, r) {
        const out = self._near;
        out.length = 0;
        const r2 = r * r;
        for (const h of self._headList) if ((h.x - x) ** 2 + (h.z - z) ** 2 <= r2) out.push(h);
        return out;
      },
      get(id) {
        return self._heads.get(id) || null;
      },
      setState(id, state, secondsLeft, name) {
        const h = self._heads.get(id);
        if (!h) return false;
        const s = Number(state) || 0;
        const left = Number.isFinite(secondsLeft) ? secondsLeft : 0;
        h.state = s;
        h.left = left;
        if (name !== undefined) h.name = name;
        const e = h.tile;
        e.inst[h.k * STRIDE + I.A] = s;
        e.inst[h.k * STRIDE + I.B] = left;
        self.renderer.writeState(h, s, left);
        return true;
      },
    };
  },

  dispose() {
    if (this._off) this._off();
    if (this._unsub) this._unsub();
    const ctx = this._ctx;
    if (ctx) {
      const q = ctx.world.tiles && ctx.world.tiles.query;
      if (q) {
        for (const e of this._tiles.values()) q.removeSolids(`props:${e.key}`);
        q.removeSolids('props:bins');
      }
      if (ctx.world.props) delete ctx.world.props;
      if (ctx.world.signals) delete ctx.world.signals;
    }
    if (this.renderer) this.renderer.dispose();
    if (this.atlas) this.atlas.texture.dispose();
    if (this.materials) for (const m of Object.values(this.materials)) m.dispose();
    if (this.root && this.root.parent) this.root.parent.remove(this.root);
  },
};
