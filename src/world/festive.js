/**
 * System `festive`: Saint Petersburg at New Year (docs/style/life.md 10.3 and 10.6): light figures on the posts of
 * Nevsky and on cables across it, stars over Liteyny and Vladimirsky, the great tree and the ice slide on Palace Square,
 * the Christmas fair with its chalets, vault of light, rink and carousel, tunnels and skies of light in the gardens,
 * wrapped trees, garlands and icicles on the shop fronts. Up from 1 December to 15 January; the fair from 12 December
 * to 10 January; the great tree is lit on 20 December.
 *
 * - What stands where is data: src/cities/<id>/festive.js. A worker lays it out once (festive/plan.js); the figures on
 *   the posts follow the lamps (`ctx.world.lamps`), the strings of the trees `ctx.world.vegetation.forEachTree`, the
 *   fronts are laid out per tile over the facade zones (festive/fronts.js).
 * - Drawing: one InstancedMesh per model (festive/models.js) with the renderer of the street furniture; all strings of
 *   lamps one instanced draw (festive/batch.js); one mesh for the lettering, one for the steam.
 * - Light: up to `LIGHTS` sources of `ctx.world.lampLight` round the camera while the city's lamps burn; the same places
 *   mirror in the wet ground (`ctx.world.weather.setLamps`).
 * - Solid things block the player (`festive:<site>` in `ctx.world.tiles.query`) and people walk round them
 *   (`ctx.world.pedestrians.setBlocks`).
 *
 * Settings («Графика»): `festive.mode` (calendar | always | off), `festive.distance`, `festive.density`,
 * `festive.shadows`.
 *
 * `ctx.world.festive`: see `api()`. Events: `festive:changed` `{ active, fair, treeLit }`.
 */
import { Group, Object3D, Vector2 } from 'three';
import { PropRenderer, composeMatrix } from './props/renderer.js';
import { makeUniforms, multisampled } from './props/material.js';
import { STRIDE, I } from './props/kinds.js';
import { FESTIVE_MODELS, M, CAROUSEL_R, SLIDE, GREAT } from './festive/models.js';
import { makeFestiveMaterial } from './festive/material.js';
import { StringBatch } from './festive/batch.js';
import { SteamBatch } from './festive/steam.js';
import { ITEM, SOLID, LAMP } from './festive/plan.js';
import { CURVE, CLUSTER, placeCurves } from './festive/strings.js';
import { GlyphWriter, Frame } from './signage/writer.js';
import { buildItemGrid } from './geom/grid.js';
import { TYPES, LAMP_STRIDE } from './lamps/catalog.js';
import { SPECIES, FAMILY } from './vegetation/species.js';

const CITIES = import.meta.glob('../cities/*/festive.js');
const CATEGORY = 'Графика';

const SETTINGS = [
  {
    key: 'festive.mode',
    label: 'Новогоднее убранство',
    description: 'Гирлянды, ёлки и ярмарка: с 1 декабря по 15 января по календарю игры, всегда или никогда',
    category: CATEGORY,
    type: 'select',
    options: [
      { value: 'calendar', label: 'по календарю' },
      { value: 'always', label: 'всегда' },
      { value: 'off', label: 'выключено' },
    ],
    default: 'calendar',
  },
  {
    key: 'festive.distance',
    label: 'Дальность новогодних огней',
    description: 'До этого расстояния видны гирлянды и фигуры; сами ёлки и домики ближе',
    category: CATEGORY,
    type: 'range',
    min: 150,
    max: 1500,
    step: 50,
    unit: 'м',
    default: 700,
    presets: { low: 300, medium: 500, high: 700, ultra: 1100 },
  },
  {
    key: 'festive.density',
    label: 'Насыщенность новогодних огней',
    description: 'Доля украшенных деревьев и витрин и мелких нитей в фигурах',
    category: CATEGORY,
    type: 'range',
    min: 0,
    max: 1,
    step: 0.1,
    default: 1,
    presets: { low: 0.4, medium: 0.7, high: 1, ultra: 1 },
  },
  {
    key: 'festive.shadows',
    label: 'Тени новогоднего убранства',
    description: 'Ёлки, домики и карусель отбрасывают тени',
    category: CATEGORY,
    type: 'bool',
    default: true,
    presets: { low: false, medium: false, high: true, ultra: true },
  },
];

const FILL_INTERVAL = 0.3;
const FILL_MOVE = 4;
/** Share of the setting to which the models are drawn (each times its own `reach`). */
const MODEL_SHARE = 0.22;
/** Sources of lamp light at most, and how far from the camera. */
const LIGHTS = 60;
const LIGHT_REACH = 130;
/** The fine lines of a figure (the detail part of a cluster) up to this distance. */
const DETAIL = 130;
/** Trees that are wound with strings, and those of them with a middle stem up to the top. */
const WOUND = new Set(SPECIES.filter((s) => s.family < FAMILY.CONIFER).map((s) => s.id));
const STEMMED = new Set(SPECIES.filter((s) => s.family === FAMILY.EGG || s.family === FAMILY.NARROW).map((s) => s.id));
/** Things seen from across the river: never dropped with their site. */
const FAR = new Set([M.great, M.planet, M.slide, M.carousel]);
const L1 = TYPES.findIndex((t) => t.name === 'L1');
const _px = new Vector2();

/** Whether day `d` (1..365) lies in the span `from`..`to`, which may run over the end of the year. */
export function inDays(d, from, to) {
  return from <= to ? d >= from && d <= to : d >= from || d <= to;
}

/**
 * What of the winter is up on a day at an hour.
 * @param {Object} city src/cities/<id>/festive.js @param {'calendar'|'always'|'off'} mode @param {number} day 1..365
 * @param {number} hour 0..24
 */
export function season(city, mode, day, hour) {
  const always = mode === 'always';
  const active = mode !== 'off' && (always || inDays(day, city.from, city.to));
  const fair = active && (always || inDays(day, city.fair.from, city.fair.to));
  return {
    active,
    fair,
    treeLit: active && (always || inDays(day, city.treeLit, city.to)),
    fairOpen: fair && hour >= city.fair.open && hour < city.fair.close,
  };
}

export default {
  id: 'festive',
  deps: ['tiles'],
  after: ['landmarks', 'lamps', 'vegetation', 'signage'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    this._ctx = ctx;
    this._off = [];
    const load = CITIES[`../cities/${ctx.city.id}/festive.js`];
    if (!load) return; // nothing to dress, nothing to set
    for (const s of SETTINGS) settings.define(s);
    const mod = await load();
    this.city = mod.default;
    this._names = { food: mod.FOOD, goods: mod.GOODS };

    this.root = new Group();
    this.root.name = 'festive';
    this.root.userData.noWaterReflection = true;
    this.root.visible = false;
    ctx.scene.add(this.root);

    this.state = { active: false, fair: false, treeLit: false, fairOpen: false };
    this._last = { x: Infinity, y: 0, z: Infinity };
    this._fillT = 0;
    this._slowT = 0;
    this._dirty = false;
    this._ms = { fill: 0, trees: 0 };
    this._handles = new Map();
    /** Entries of the model renderer. @type {Object[]} */
    this._entries = [];
    /** Sources of strings: `{ curves, clusters, front? }`. @type {Set<Object>} */
    this._strings = new Set();
    this._frontTiles = new Map();
    this._posts = null;
    this._treeSrc = null;

    this._off.push(
      events.on('settings:changed', (e) => {
        if (!e || typeof e.key !== 'string' || !e.key.startsWith('festive.')) return;
        if (e.key === 'festive.shadows' && this.renderer) this.renderer.setShadows(!!e.value);
        if (e.key === 'festive.density') this._treeKey = '';
        this._slowT = 0;
        this._dirty = true;
      }),
    );
    ctx.world.festive = this.api();
    this._season();
    // the city in winter is built when the winter comes, once
    if (this.state.active) await this._build();
  },

  _season() {
    const { settings, env, events } = this._ctx;
    const s = season(this.city, settings.get('festive.mode'), Number.isFinite(env.dayOfYear) ? Math.floor(env.dayOfYear) : 172, env.time || 0);
    const o = this.state;
    const changed = s.active !== o.active || s.fair !== o.fair || s.treeLit !== o.treeLit;
    this.state = s;
    if (changed) {
      this._dirty = true;
      this._blocked = null;
      if (this.plan) this._apply();
      // tiles that came while nothing hung have no garlands yet
      if (s.active && !o.active && this._layerDef) this._register();
      events.emit('festive:changed', { active: s.active, fair: s.fair, treeLit: s.treeLit });
    }
    return changed;
  },

  /** Load models and layout (worker) and make the meshes. */
  _build() {
    if (!this._building) this._building = this._make().catch((err) => console.warn('[festive]', err));
    return this._building;
  },

  async _make() {
    const ctx = this._ctx;
    const { settings } = ctx;
    const token = ctx.engine && ctx.engine.busy ? ctx.engine.busy.begin('festive') : 0;
    try {
      await ctx.workers.broadcast('festive.setup', { tileSize: ctx.city.tileSize, style: ctx.city.style || {} });
      const [models, plan] = await Promise.all([ctx.workers.call('festive.models', {}), ctx.workers.call('festive.plan', { city: this.city, ...this._names })]);
      if (this._gone) return;
      this.U = makeUniforms(ctx.env.uniforms);
      this.U.uFestTurn = { value: 0 };
      this.U.uFestLit = { value: 1 };
      this.material = makeFestiveMaterial(this.U);
      this.renderer = new PropRenderer({ parent: this.root, models, material: this.material, water: this.material, faces: this.material, uniforms: this.U, defs: FESTIVE_MODELS, name: 'festive' });
      this.renderer.setShadows(settings.get('festive.shadows'));
      // (the lamp light would find the material by itself, but only after the shader was compiled once without it)
      const LL = ctx.world.lampLight;
      if (LL && LL.apply) LL.apply(this.material, { body: true });
      this.batch = new StringBatch(ctx.env, { capacity: 8192 });
      this.root.add(this.batch.mesh);
      this.steam = new SteamBatch(ctx.env);
      this.root.add(this.steam.mesh);
      this.plan = plan;
      this._planStrings = { curves: plan.curves, clusters: plan.clusters };
      this._strings.add(this._planStrings);
      this._makeEntries(plan);
      this._layer();
      this._apply();
      if (ctx.world.signage) this._makeSigns();
    } finally {
      if (token) ctx.engine.busy.end(token);
    }
  },

  /** Is a site up now? -1: the streets. */
  _up(site) {
    if (site < 0) return this.state.active;
    return this.state.active && (!this.plan.sites[site].fair || this.state.fair);
  },

  _entry(items, idx, cx, cz, site) {
    const n = idx.length;
    const mats = new Float32Array(n * 16);
    const inst = new Float32Array(n * STRIDE);
    const lists = FESTIVE_MODELS.map(() => []);
    idx.forEach((k, q) => {
      const o = k * ITEM;
      const r = q * STRIDE;
      inst[r + I.SEED] = items[o + 8];
      inst[r + I.TINT] = items[o + 9];
      inst[r + I.A] = items[o + 10];
      composeMatrix(mats, q * 16, items[o + 1], items[o + 2], items[o + 3], items[o + 4], 0, items[o + 5], items[o + 6], items[o + 7]);
      lists[items[o]].push(q);
    });
    return { cx, cz, site, inst, mats, byModel: lists.map((l) => (l.length ? Int32Array.from(l) : null)), faces: new Float32Array(0), fmats: null, fuv: null, heads: null };
  },

  _makeEntries(plan) {
    const groups = new Map();
    for (let k = 0; k < plan.itemSite.length; k++) {
      const s = plan.itemSite[k];
      const o = k * ITEM;
      const far = FAR.has(plan.items[o]);
      const key = far ? `far:${s}` : s >= 0 ? `s:${s}` : `c:${Math.floor(plan.items[o + 1] / 200)}:${Math.floor(plan.items[o + 3] / 200)}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { idx: [], site: s, far }));
      g.idx.push(k);
    }
    for (const g of groups.values()) {
      const o = g.idx[0] * ITEM;
      const site = g.site >= 0 ? plan.sites[g.site] : null;
      const e = this._entry(plan.items, g.idx, site ? site.x : (Math.floor(plan.items[o + 1] / 200) + 0.5) * 200, site ? site.z : (Math.floor(plan.items[o + 3] / 200) + 0.5) * 200, g.site);
      e.far = g.far;
      this._entries.push(e);
    }
  },

  /** Solids, blocks for people, mirrors in the wet ground: what follows the season. */
  _apply() {
    const ctx = this._ctx;
    const P = this.plan;
    const q = ctx.world.tiles.query;
    const bySite = new Map();
    const blocks = [];
    for (let k = 0; k < P.solidSite.length; k++) {
      const s = P.solidSite[k];
      if (!this._up(s)) continue;
      const o = k * SOLID;
      const [x, z, ux, uz, hx, hz, y0, y1, round] = P.solids.subarray(o, o + SOLID);
      if (round) blocks.push(x, z, ux, uz, hx + 0.1, hz + 0.1);
      if (y1 - y0 < 0.1) continue;
      let segs = bySite.get(s);
      if (!segs) bySite.set(s, (segs = []));
      // seen from above with +z to the viewer, the solid lies on the left of each side
      const c = [[-hx, -hz], [-hx, hz], [hx, hz], [hx, -hz]].map(([a, b]) => [x + ux * a - uz * b, z + uz * a + ux * b]);
      for (let i = 0; i < 4; i++) {
        const a = c[i];
        const b = c[(i + 1) % 4];
        segs.push([a[0], a[1], b[0], b[1], y0, y1]);
      }
    }
    if (q) {
      for (const id of this._solidIds || []) q.removeSolids(id);
      this._solidIds = [];
      for (const [s, list] of bySite) {
        // sets are local to a corner, so that float32 keeps centimetres; the street's things go by blocks of 250 m
        const cells = new Map();
        for (const g of list) {
          const key = s >= 0 ? 'a' : `${Math.floor(g[0] / 250)}`;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(g);
        }
        for (const [key, segs] of cells) {
          const ox = Math.floor(segs[0][0] / 50) * 50;
          const oz = Math.floor(segs[0][1] / 50) * 50;
          const f = new Float32Array(segs.length * 6);
          segs.forEach((g, i) => f.set([g[0] - ox, g[1] - oz, g[2] - ox, g[3] - oz, g[4], g[5]], i * 6));
          const grid = buildItemGrid(f, segs.length, 6, 0, 1, 2, 2, 8);
          const id = `festive:${s}:${key}`;
          if (grid) q.addSolids(id, ox, oz, f, grid, null, null);
          this._solidIds.push(id);
        }
      }
    }
    this._blockRects = Float32Array.from(blocks);
    this._blockedAt = null;
    const xyz = [];
    const steam = [];
    for (let k = 0; k < P.lightSite.length; k++) if (this._lightUp(k)) xyz.push(P.lights[k * LAMP], P.lights[k * LAMP + 1], P.lights[k * LAMP + 2]);
    for (let k = 0; k < P.steamSite.length; k++) if (this._up(P.steamSite[k])) steam.push(P.steam[k * 3], P.steam[k * 3 + 1], P.steam[k * 3 + 2]);
    this._mirrors = Float32Array.from(xyz);
    this._mirrorsTo = null;
    this.steam.set(Float32Array.from(steam));
    if (this._signs) this._signs.visible = this.state.fair;
    this._dirty = true;
  },

  /** The lights of the great tree burn from its own day on. */
  _lightUp(k) {
    const s = this.plan.lightSite[k];
    return this._up(s) && (s < 0 || this.plan.sites[s].id !== 'palace' || this.state.treeLit);
  },

  /** The lettering of the fair: one mesh. */
  async _makeSigns() {
    const sg = this._ctx.world.signage;
    try {
      await sg.ready;
      if (this._gone || !this.plan.signs.length) return;
      const gw = new GlyphWriter(sg.metrics);
      for (const s of this.plan.signs) {
        const l = sg.fitLine(s.text, { face: s.serif ? sg.FACE.serifBold : sg.FACE.condBold, cap: s.cap, maxW: s.width, minCap: s.cap * 0.45 });
        if (!l) continue;
        const c = Math.cos(s.yaw);
        const n = Math.sin(s.yaw);
        gw.line(new Frame([s.x, s.y, s.z], [c, 0, -n], [n, 0, c]), l, -l.w / 2, 0, 0, { col: s.color, lit: s.lit });
      }
      const mesh = sg.glyphMesh(gw.data());
      mesh.name = 'festive-signs';
      mesh.frustumCulled = false;
      mesh.visible = this.state.fair;
      this._signs = mesh;
      this.root.add(mesh);
    } catch (err) {
      console.warn('[festive] signs', err);
    }
  },

  /** The shop fronts come with the near tiles. */
  _layer() {
    const ctx = this._ctx;
    const tiles = ctx.world.tiles;
    const self = this;
    const F = this.city.fronts;
    if (!F || this._layerDef) return;
    this._layerDef = {
      id: 'festive',
      lods: ['near'],
      async build(tile, lod, env) {
        const prev = tile.objects && tile.objects.get('festive');
        if (prev && self._frontTiles.has(prev)) return prev;
        const list = tile.data && tile.data.buildings;
        if (!tile.bytes || !list || !self.state.active) return null;
        const LM = ctx.world.landmarks;
        const skip = LM && LM.isReplaced ? list.filter((b) => LM.isReplaced(b.id)).map((b) => b.id) : [];
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call('festive.fronts', { bytes, i: tile.i, j: tile.j, streets: F.streets, share: F.share, skip }, { transfer: [bytes.buffer], priority: env.priority + 1, signal: env.signal });
        if (!res || (!res.count && !res.curves.length)) return null;
        const obj = new Object3D();
        obj.name = 'festive-fronts';
        const T = ctx.city.tileSize;
        const idx = Array.from({ length: res.count }, (_, k) => k);
        const e = { strings: { curves: res.curves, clusters: res.clusters, front: true }, entry: self._entry(res.items, idx, (tile.i + 0.5) * T, -(tile.j + 0.5) * T, -1) };
        self._frontTiles.set(obj, e);
        self._strings.add(e.strings);
        self._entries.push(e.entry);
        self._dirty = true;
        return obj;
      },
      dispose(object) {
        const e = self._frontTiles.get(object);
        if (!e) return;
        self._frontTiles.delete(object);
        self._strings.delete(e.strings);
        const k = self._entries.indexOf(e.entry);
        if (k >= 0) self._entries.splice(k, 1);
        self._dirty = true;
      },
    };
    this._register();
  },

  /** Registering again builds the shown tiles again. */
  _register() {
    if (this._layerOff) this._layerOff();
    this._layerOff = this._ctx.world.tiles.registerLayer(this._layerDef);
  },

  /** The figures on the posts of Nevsky: the lamps of the loaded tiles. */
  _postFigures() {
    const L = this._ctx.world.lamps;
    const C = this.city.posts;
    if (!L || !L.tiles || !C || L.version === this._lampsVersion) return;
    this._lampsVersion = L.version;
    const at = [];
    for (const rec of L.tiles.values()) {
      const a = rec.lamps;
      if (!a) continue;
      for (let o = 0; o < a.length; o += LAMP_STRIDE) if (a[o + 4] === L1 && this._onStreet(a[o], -a[o + 2])) at.push(a[o], a[o + 1], a[o + 2], a[o + 3]);
    }
    const n = at.length / 4;
    if (this._posts) {
      this._strings.delete(this._posts);
      this._entries = this._entries.filter((e) => !e.post);
      this._posts = null;
    }
    this._postCount = n;
    if (!n) return;
    const T = this.plan.post;
    const cn = T.curves.length / CURVE;
    const curves = new Float32Array(n * cn * CURVE);
    const clusters = new Float32Array((n * T.clusters.length));
    const items = [];
    for (let k = 0; k < n; k++) {
      const [x, y, z, compass] = at.slice(k * 4, k * 4 + 4);
      // lamps give a compass yaw; the figure's x lies along the arms
      const yaw = -compass;
      placeCurves(T, curves, k * cn, x, y, z, yaw);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      for (let q = 0; q < T.clusters.length; q += CLUSTER) {
        const o = k * T.clusters.length + q;
        clusters.set(T.clusters.subarray(q, q + CLUSTER), o);
        const px = T.clusters[q];
        const pz = T.clusters[q + 2];
        clusters[o] = x + px * c + pz * s;
        clusters[o + 1] = y + T.clusters[q + 1];
        clusters[o + 2] = z - px * s + pz * c;
        clusters[o + 4] += k * cn;
        clusters[o + 7] = -1;
      }
      for (const b of T.balls) items.push(b[3] > 0.15 ? M.ball : M.ballSmall, x + b[0] * c + b[2] * s, y + b[1], z - b[0] * s + b[2] * c, yaw, b[3], b[3], b[3], ((k * 7 + items.length) % 97) / 97, b[4], 0, 0);
    }
    this._posts = { curves, clusters };
    this._strings.add(this._posts);
    const f = Float32Array.from(items);
    const cells = new Map();
    for (let k = 0; k < f.length / ITEM; k++) {
      const key = `${Math.floor(f[k * ITEM + 1] / 200)}:${Math.floor(f[k * ITEM + 3] / 200)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(k);
    }
    for (const [key, idx] of cells) {
      const [i, j] = key.split(':').map(Number);
      const e = this._entry(f, idx, (i + 0.5) * 200, (j + 0.5) * 200, -1);
      e.post = true;
      this._entries.push(e);
    }
    this._dirty = true;
  },

  /** Is a point (planar) on the decorated length of Nevsky? */
  _onStreet(e, n) {
    const C = this.city.posts;
    if (!C) return false;
    const dx = C.to[0] - C.from[0];
    const dn = C.to[1] - C.from[1];
    const L = Math.hypot(dx, dn);
    const t = ((e - C.from[0]) * dx + (n - C.from[1]) * dn) / L;
    const s = ((e - C.from[0]) * dn - (n - C.from[1]) * dx) / L;
    return t >= 0 && t <= L && Math.abs(s) <= C.reach;
  },

  /** Strings of the trees along the streets of the list, when trees come or go. */
  async _wrapTrees() {
    const V = this._ctx.world.vegetation;
    if (!V || typeof V.forEachTree !== 'function' || this._wrapping || !this.city.trees) return;
    const cam = this._ctx.camera.position;
    const D = this._ctx.settings.get('festive.distance');
    const density = this._ctx.settings.get('festive.density');
    const key = `${V.stats ? V.stats().trees : 0}:${density}`;
    if (key === this._treeKey) return;
    const out = [];
    const seen = new Set();
    for (const row of this.city.trees) {
      for (let k = 0; k + 1 < row.line.length; k++) {
        const [a, b] = [row.line[k], row.line[k + 1]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const cx = (a[0] + b[0]) / 2;
        const cz = -(a[1] + b[1]) / 2;
        if (Math.hypot(cx - cam.x, cz - cam.z) > L / 2 + row.r + D + 200) continue;
        const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        V.forEachTree(cx, cz, L / 2 + row.r, (x, y, z, h, cr, species, flags, trunk) => {
          const t = (x - a[0]) * u[0] + (-z - a[1]) * u[1];
          const s = (x - a[0]) * u[1] - (-z - a[1]) * u[0];
          if (t < -2 || t > L + 2 || Math.abs(s) > row.r || h < 3 || !WOUND.has(species)) return;
          const id = Math.round(x * 10) * 65536 + Math.round(z * 10);
          if (seen.has(id)) return;
          seen.add(id);
          const seed = (((Math.round(x * 3) * 73 + Math.round(z * 3) * 151) % 997) + 997) % 997 / 997;
          if (seed * row.every > density) return;
          out.push(x, y, z, h, Math.max(0.06, trunk / 2 || 0.15), cr, seed, STEMMED.has(species) ? 1 : 0);
        });
      }
    }
    this._treeKey = key;
    this._wrapping = true;
    try {
      const t0 = performance.now();
      const set = out.length ? await this._ctx.workers.call('festive.trees', { trees: Float32Array.from(out) }) : null;
      this._ms.trees = performance.now() - t0;
      if (this._treeSrc) this._strings.delete(this._treeSrc);
      this._treeSrc = set;
      this._treeCount = out.length / 8;
      if (set) this._strings.add(set);
      this._dirty = true;
    } finally {
      this._wrapping = false;
    }
  },

  /** The strings within the distance go to the batch. */
  _fillStrings(cam, D) {
    const B = this.batch;
    const density = this._ctx.settings.get('festive.density');
    const detail = DETAIL * (0.4 + 0.6 * density);
    B.begin();
    for (const src of this._strings) {
      const c = src.clusters;
      const reach = src.front ? D * 0.5 : D;
      for (let o = 0; o < c.length; o += CLUSTER) {
        const s = c[o + 7];
        if (s >= 0 && (!this._up(s) || (this.plan.sites[s].id === 'palace' && !this.state.treeLit))) continue;
        const d = Math.hypot(c[o] - cam.x, c[o + 1] - cam.y, c[o + 2] - cam.z) - c[o + 3];
        if (d > reach) continue;
        B.add(src.curves, c[o + 4], d < detail ? c[o + 6] : c[o + 5]);
      }
    }
    B.end();
  },

  /** Sources of light round the camera. */
  _lights(cam) {
    const LL = this._ctx.world.lampLight;
    const H = this._handles;
    if (LL !== this._LL) {
      H.clear();
      this._LL = LL;
    }
    const P = this.plan;
    const on = LL && this.root.visible && (this._ctx.env.lampsOn || 0) > 0.3;
    const near = [];
    if (on) {
      for (let k = 0; k < P.lightSite.length; k++) {
        if (!this._lightUp(k)) continue;
        const o = k * LAMP;
        // what burns already keeps its place by fifteen metres
        const d = Math.hypot(P.lights[o] - cam.x, P.lights[o + 1] - cam.y, P.lights[o + 2] - cam.z) - (H.has(k) ? 15 : 0);
        if (d < LIGHT_REACH) near.push([d, k]);
      }
      near.sort((a, b) => a[0] - b[0]);
      near.length = Math.min(near.length, LIGHTS);
    }
    const want = new Set(near.map((q) => q[1]));
    for (const [k, h] of H) {
      if (want.has(k)) continue;
      h.remove();
      H.delete(k);
    }
    for (const k of want) {
      if (H.has(k)) continue;
      const a = P.lights;
      const o = k * LAMP;
      const hex = (v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2));
      H.set(k, LL.addSource({ x: a[o], y: a[o + 1], z: a[o + 2], color: (hex(a[o + 3]) << 16) | (hex(a[o + 4]) << 8) | hex(a[o + 5]), intensity: a[o + 6], radius: a[o + 7], raw: true }));
    }
  },

  update(dt, ctx) {
    if (!this.city) return;
    this._slowT -= dt;
    if (this._slowT <= 0) {
      this._slowT = 0.5;
      this._season();
      if (this.state.active && !this.plan) {
        this._build();
        return;
      }
      if (this.plan) {
        if (this.state.active) {
          this._postFigures();
          this._wrapTrees();
        }
        // the crowd and the weather may come later than this system
        const people = ctx.world.pedestrians;
        if (people && people.setBlocks && this._blockedAt !== people) {
          this._blockedAt = people;
          people.setBlocks('festive', this._blockRects.length ? this._blockRects : null);
        }
        const W = ctx.world.weather;
        if (W && W.setLamps && this._mirrorsTo !== W) {
          this._mirrorsTo = W;
          W.setLamps('festive', this._mirrors.length ? this._mirrors : null);
        }
        this._lights(ctx.camera.position);
        this.root.visible = this.state.active;
      }
    }
    if (!this.plan) return;
    const c = this.renderer.counter;
    this._lastFrame = { calls: c.calls, triangles: Math.round(c.triangles) };
    c.calls = 0;
    c.triangles = 0;
    if (!this.root.visible) return;
    if (this.state.fairOpen) this.U.uFestTurn.value = (this.U.uFestTurn.value + Math.min(dt, 0.1) * 0.42) % (Math.PI * 2 * 9);
    this.U.uPropMsaa.value = multisampled(ctx) ? 1 : 0;
    const cam = ctx.camera.position;
    const D = ctx.settings.get('festive.distance');
    ctx.renderer.getDrawingBufferSize(_px);
    const fov = ctx.camera.isPerspectiveCamera ? ctx.camera.fov : 60;
    this.batch.setView(_px.y / (2 * Math.tan((fov * Math.PI) / 360)), D * 0.8, D, 1);
    this._fillT -= dt;
    const L = this._last;
    const moved = (cam.x - L.x) ** 2 + (cam.y - L.y) ** 2 + (cam.z - L.z) ** 2 > FILL_MOVE * FILL_MOVE;
    if (this._dirty || (this._fillT <= 0 && moved)) {
      const t0 = performance.now();
      this._dirty = false;
      this._fillT = FILL_INTERVAL;
      L.x = cam.x;
      L.y = cam.y;
      L.z = cam.z;
      this.renderer.distance = D * MODEL_SHARE;
      const list = [];
      for (const e of this._entries) {
        if (!this._up(e.site)) continue;
        if (e.far) {
          // (the renderer drops whole entries by their centre)
          e.cx = cam.x;
          e.cz = cam.z;
        }
        list.push(e);
      }
      this.renderer.fill(list, cam);
      this._fillStrings(cam, D);
      this.steam.near(cam);
      this._ms.fill = performance.now() - t0;
    }
  },

  api() {
    const self = this;
    return {
      root: this.root,
      /** Is the decoration up at all? */
      get active() {
        return self.state.active;
      },
      /** Do the chalets, the slide, the rink and the carousel stand? */
      get fair() {
        return self.state.fair;
      },
      /** Is the fair selling now (12:00-21:00)? The carousel turns then. */
      get fairOpen() {
        return self.state.fairOpen;
      },
      get treeLit() {
        return self.state.treeLit;
      },
      /** Angle of the carousel, radians, about +y, and its size: horses at `r` 2.4..3.4 m on both decks. */
      carousel: {
        r: CAROUSEL_R,
        get turn() {
          return self.U ? self.U.uFestTurn.value : 0;
        },
      },
      slide: SLIDE,
      tree: GREAT,
      /** `[{ id, name, x, z, r, fair, up }]` */
      sites() {
        return self.plan ? self.plan.sites.map((s, k) => ({ ...s, up: self._up(k) })) : [];
      },
      /**
       * Places for people and sounds that are up now: `[{ kind, site, x, y, z, yaw, ... }]`, yaw = the way one faces
       * (rotation about +y, 0 = +z = south). Kinds: seller, buyer (`goods`, `name`), table, gather (round the great
       * tree), photo, entrance, tree, carousel, carouselQueue, slideTop, slideFoot (`lane`), slideQueue, rink
       * (`hx`, `hz`).
       */
      places(kind) {
        if (!self.plan) return [];
        return self.plan.places.filter((p) => (!kind || p.kind === kind) && self._up(p.site));
      },
      /** Do figures of this system hang over a point of the street, so that no plain string is needed? */
      covers: (x, z) => !!self.plan && self._onStreet(x, -z),
      stats() {
        if (!self.plan || !self.state.active) return { active: self.state.active, built: !!self.plan, draws: 0, triangles: 0 };
        const r = self.renderer.stats();
        const more = (self.batch.mesh.visible ? 1 : 0) + (self._signs && self._signs.visible ? 1 : 0) + (self.steam.mesh.visible ? 1 : 0);
        return {
          ...self.state,
          draws: r.draws + more,
          triangles: r.triangles + self.batch.triangles(),
          curves: self.batch.count,
          posts: self._postCount || 0,
          trees: self._treeCount || 0,
          fronts: self._frontTiles.size,
          lights: self._handles.size,
          per: r.per,
          fillMs: Math.round(self._ms.fill * 100) / 100,
          lastFrame: self._lastFrame,
        };
      },
    };
  },

  dispose() {
    this._gone = true;
    const ctx = this._ctx;
    for (const f of [...(this._off || []), this._layerOff]) if (typeof f === 'function') f();
    if (!ctx) return;
    for (const h of (this._handles || new Map()).values()) h.remove();
    const q = ctx.world.tiles && ctx.world.tiles.query;
    if (q) for (const id of this._solidIds || []) q.removeSolids(id);
    if (ctx.world.pedestrians && ctx.world.pedestrians.setBlocks) ctx.world.pedestrians.setBlocks('festive', null);
    if (ctx.world.weather && ctx.world.weather.setLamps) ctx.world.weather.setLamps('festive', null);
    if (this.renderer) this.renderer.dispose();
    if (this.batch) this.batch.dispose();
    if (this.steam) this.steam.dispose();
    if (this._signs) this._signs.geometry.dispose();
    if (this.material) this.material.dispose();
    if (this.root && this.root.parent) this.root.parent.remove(this.root);
    if (ctx.world.festive) delete ctx.world.festive;
  },
};
