/**
 * System `vegetation`: everything that grows — trees, shrubs, hedges, lawns, flower beds and hanging baskets —
 * through the seasons (docs/style/street.md §11, §10.11, §6.3; life.md §2.1).
 *
 * - What grows where is read from the tiles in a worker (vegetation/classify.js): every tree prop of the data
 *   becomes a tree, its species chosen by context (street row, canal bank, old garden, yard, Soviet district) and
 *   by the named gardens (vegetation/gardens.js); tier E verges without mapped trees get rows of their own; the
 *   parade streets stay treeless.
 * - Trees and shrubs (vegetation/trees.js): full models near the camera, cheap models further, impostors up to
 *   the draw distance, cross-faded. One instanced draw call per family and level, whatever the number of trees.
 * - Lawns (vegetation/grass.js): blades of grass around the player, mown or rough by place, flowers in the beds
 *   in season; the lawn colour of the ground follows the season and autumn leaves lie on it
 *   (vegetation/ground.js, a shader extension stacked on the shared land material).
 * - Hedges and hanging baskets (vegetation/hedges.js).
 * - The green architecture of the formal gardens (vegetation/gardenworks.js, built per tile by
 *   vegetation/treillage.js from the garden's plan): berceaux, lattice gates and domes, the basins of the fountains
 *   with their water in season and their boarding in winter.
 * - Its pools with a level of their own (vegetation/pond.js): still water that mirrors the sky and the trees.
 *
 * Season: `ctx.env.dayOfYear` (setting `sky.day`), wind `ctx.env.uniforms.uWind`, snow cover `uSnow`.
 *
 * Settings («Графика»): `vegetation.treeDistance`, `vegetation.detailDistance`, `vegetation.modelDistance`,
 * `vegetation.treeDensity`, `vegetation.grassDistance`, `vegetation.grassDensity`, `vegetation.worksDistance`,
 * `vegetation.shadows`.
 *
 * `ctx.world.vegetation`: see `VegetationApi` at the end of this file.
 */
import { Group, Object3D } from 'three';
import { createLeafAtlas, createBarkTexture } from './vegetation/textures.js';
import { createSpeciesTexture, createSharedUniforms } from './vegetation/material.js';
import { bakeImpostors } from './vegetation/impostor.js';
import { TreeRenderer } from './vegetation/trees.js';
import { Grass } from './vegetation/grass.js';
import { Hedges, Baskets } from './vegetation/hedges.js';
import { GardenWorks } from './vegetation/gardenworks.js';
import { GardenPonds } from './vegetation/pond.js';
import { applyGroundSeason } from './vegetation/ground.js';
import { LitterMask } from './vegetation/litter.js';
import { FAMILY, FAMILY_COUNT, SPECIES, foliage, leafLitter, seasonOf } from './vegetation/species.js';
import { INSTANCE_STRIDE, INST } from './vegetation/classify.js';
import { cityGardens, keepOutOf } from './vegetation/gardens.js';
import { cityGround } from './roads/cityGround.js';

const SETTINGS = [
  {
    key: 'vegetation.treeDistance',
    label: 'Дальность деревьев',
    description: 'До этого расстояния видны деревья (дальние — плоскими силуэтами); не дальше загруженных кварталов',
    category: 'Графика',
    type: 'range',
    min: 300,
    max: 3000,
    step: 100,
    unit: 'м',
    default: 1600,
    presets: { low: 600, medium: 1000, high: 1600, ultra: 2600 },
  },
  {
    key: 'vegetation.detailDistance',
    label: 'Дальность подробных деревьев',
    description: 'Ближе этого деревья строятся полностью: ствол, ветви, листва',
    category: 'Графика',
    type: 'range',
    min: 15,
    max: 120,
    step: 5,
    unit: 'м',
    default: 38,
    presets: { low: 20, medium: 30, high: 38, ultra: 60 },
  },
  {
    key: 'vegetation.modelDistance',
    label: 'Дальность объёмных деревьев',
    description: 'Дальше подробных, но ближе этого деревья — упрощённые объёмные модели, а не силуэты',
    category: 'Графика',
    type: 'range',
    min: 60,
    max: 400,
    step: 10,
    unit: 'м',
    default: 150,
    presets: { low: 80, medium: 110, high: 150, ultra: 240 },
  },
  {
    key: 'vegetation.treeDensity',
    label: 'Густота деревьев',
    description: 'Доля показанных деревьев и кустов',
    category: 'Графика',
    type: 'range',
    min: 0.2,
    max: 1,
    step: 0.05,
    default: 1,
    presets: { low: 0.6, medium: 0.85, high: 1, ultra: 1 },
  },
  {
    key: 'vegetation.grassDistance',
    label: 'Дальность травы',
    description: 'Радиус вокруг игрока, где на газонах видны стебли травы (0 — без травы)',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 80,
    step: 5,
    unit: 'м',
    default: 25,
    presets: { low: 0, medium: 15, high: 25, ultra: 40 },
  },
  {
    key: 'vegetation.grassDensity',
    label: 'Густота травы',
    description: 'Сколько пучков травы на квадратный метр газона',
    category: 'Графика',
    type: 'range',
    min: 0.2,
    max: 2,
    step: 0.1,
    default: 1,
    presets: { low: 0.4, medium: 0.7, high: 1, ultra: 1.4 },
  },
  {
    key: 'vegetation.worksDistance',
    label: 'Дальность садовых построек',
    description: 'До этого расстояния видны трельяжные галереи, беседки, ворота боскетов и чаши фонтанов в садах',
    category: 'Графика',
    type: 'range',
    min: 80,
    max: 800,
    step: 20,
    unit: 'м',
    default: 360,
    presets: { low: 160, medium: 260, high: 360, ultra: 600 },
  },
  {
    key: 'vegetation.shadows',
    label: 'Тени деревьев',
    description: 'Деревья вблизи отбрасывают тени (кружевная тень листвы)',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  },
];

export default {
  id: 'vegetation',
  deps: ['tiles'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    const tiles = ctx.world.tiles;
    for (const s of SETTINGS) settings.define(s);
    this._ctx = ctx;
    this.root = new Group();
    this.root.name = 'vegetation';
    ctx.scene.add(this.root);

    const T = ctx.city.tileSize;
    const rules = cityGardens(ctx.city.id);
    const ground = cityGround(ctx.city.id).ground;
    const synth = () => settings.get('vegetation.treeDensity');
    await ctx.workers.broadcast('vegetation.setup', {
      tileSize: T,
      curbHeight: ctx.city.curbHeight,
      rules,
      parade: (ground && ground.parade) || [],
      synth: 1,
    });

    // models: full per family, cheap broad-leaved and conifer
    const jobs = [];
    for (let f = 0; f < FAMILY_COUNT; f++) jobs.push(ctx.workers.call('vegetation.geometry', { family: f, lod: 0, seed: 3 }));
    jobs.push(ctx.workers.call('vegetation.geometry', { family: FAMILY.EGG, lod: 1, seed: 5 }));
    jobs.push(ctx.workers.call('vegetation.geometry', { family: FAMILY.CONIFER, lod: 1, seed: 5 }));
    const models = await Promise.all(jobs);
    const lod0 = models.slice(0, FAMILY_COUNT);
    const lod1 = models.slice(FAMILY_COUNT);

    this.leaves = createLeafAtlas();
    this.bark = createBarkTexture();
    this.species = createSpeciesTexture();
    this.shared = createSharedUniforms(ctx.env.uniforms, { leaves: this.leaves, bark: this.bark, species: this.species.texture });
    this.impostors = bakeImpostors(ctx.renderer, lod0, this.leaves);
    this.trees = new TreeRenderer({ parent: this.root, shared: this.shared, lod0, lod1, impostors: this.impostors, tileSize: T });
    this.grass = new Grass({ parent: this.root, envUniforms: ctx.env.uniforms, groundY: ctx.city.curbHeight, tileSize: T });
    this.grass.configure(settings.get('vegetation.grassDistance'), settings.get('vegetation.grassDensity'));
    this.hedges = new Hedges({ parent: this.root, shared: this.shared, groundY: ctx.city.curbHeight });
    this.baskets = new Baskets({ parent: this.root, shared: this.shared });
    this.litter = new LitterMask();
    this.groundSeason = tiles.materials && tiles.materials.land ? applyGroundSeason(tiles.materials.land, rules.gravel, ctx.env.uniforms, this.litter) : null;
    this.works = new GardenWorks({ parent: this.root, shared: this.shared, query: tiles.query || null, env: ctx.env, season: this.groundSeason });
    this.works.setDistance(settings.get('vegetation.worksDistance'));
    this.works.setShadows(settings.get('vegetation.shadows'));
    this.ponds = new GardenPonds({ ctx, parent: this.root, ponds: rules.ponds });
    // every vegetation draw (main and shadow passes) lands in the trees' frame counter: stats().lastFrame
    const counted = (mesh, per) => {
      const c = this.trees.counter;
      mesh.onAfterRender = () => {
        c.calls++;
        c.triangles += mesh.geometry.instanceCount * per;
      };
      const before = mesh.onBeforeShadow;
      mesh.onBeforeShadow = function (...args) {
        before.apply(this, args);
        if (!mesh.geometry.instanceCount) return;
        c.shadowCalls++;
        c.triangles += mesh.geometry.instanceCount * per;
      };
    };
    counted(this.hedges.mesh, this.hedges.trianglesPer);
    counted(this.baskets.mesh, this.baskets.trianglesPer);
    for (const r of this.grass.rings) counted(r.mesh, r.trianglesPer);

    /** @type {Map<Object3D, {key: string, i: number, j: number, cx: number, cz: number, trees: Float32Array, shrubs: Float32Array, hedges: Float32Array, baskets: Float32Array, lawns: Array}>} */
    this._tiles = new Map();
    this._byKey = new Map();
    const self = this;
    const layer = {
      id: 'vegetation',
      lods: ['near', 'mid'],
      async build(tile, lod, env) {
        const prev = tile.objects && tile.objects.get('vegetation');
        if (prev && self._tiles.has(prev)) return prev;
        if (!tile.bytes) return null;
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call(
          'vegetation.tile',
          { bytes, i: tile.i, j: tile.j, synth: synth() },
          { transfer: [bytes.buffer], priority: env.priority + (lod === 'mid' ? 2 : 0), signal: env.signal },
        );
        if (!res) return null;
        const obj = new Object3D();
        obj.name = 'vegetation-tile';
        const entry = {
          key: `${tile.i}_${tile.j}`,
          i: tile.i,
          j: tile.j,
          cx: (tile.i + 0.5) * T,
          cz: -(tile.j + 0.5) * T,
          trees: res.trees,
          shrubs: res.shrubs,
          hedges: res.hedges,
          baskets: res.baskets,
          lawns: res.lawns,
          holes: res.holes || [],
          works: res.works || null,
          ox: tile.i * T,
          oz: -tile.j * T,
          stats: res.stats,
        };
        self.works.add(entry);
        self._tiles.set(obj, entry);
        self._byKey.set(entry.key, entry);
        self._changed = true;
        return obj;
      },
      dispose(object) {
        const e = self._tiles.get(object);
        if (!e) return;
        self._tiles.delete(object);
        self.works.remove(e);
        if (self._byKey.get(e.key) === e) self._byKey.delete(e.key);
        self._changed = true;
      },
    };
    this._layer = layer;
    this._off = tiles.registerLayer(layer);

    const applyBands = () =>
      this.trees.setBands({
        d0: settings.get('vegetation.detailDistance'),
        d1: settings.get('vegetation.modelDistance'),
        dt: settings.get('vegetation.treeDistance'),
      });
    applyBands();
    this.trees.setDensity(settings.get('vegetation.treeDensity'));
    this.trees.setShadows(settings.get('vegetation.shadows'));
    this.hedges.setShadows(settings.get('vegetation.shadows'));
    this._unsub = events.on('settings:changed', (e) => {
      if (!e || typeof e.key !== 'string' || !e.key.startsWith('vegetation.')) return;
      if (e.key === 'vegetation.detailDistance' || e.key === 'vegetation.modelDistance' || e.key === 'vegetation.treeDistance') applyBands();
      else if (e.key === 'vegetation.treeDensity') {
        this.trees.setDensity(e.value);
        this._off = tiles.registerLayer(layer); // the verge rows are made in the worker at this density
      } else if (e.key === 'vegetation.shadows') {
        this.trees.setShadows(!!e.value);
        this.hedges.setShadows(!!e.value);
        this.works.setShadows(!!e.value);
      } else if (e.key === 'vegetation.worksDistance') {
        this.works.setDistance(e.value);
      } else if (e.key === 'vegetation.grassDistance' || e.key === 'vegetation.grassDensity') {
        this.grass.configure(settings.get('vegetation.grassDistance'), settings.get('vegetation.grassDensity'));
      }
    });
    // the statues of the landmark models: the trellis walls make room for each (vegetation/classify.js); the
    // landmark system starts after this one and says when it knows them
    const sendStatues = () => {
      const lm = ctx.world.landmarks;
      const keepOut = keepOutOf(lm && typeof lm.anchors === 'function' ? lm.anchors('statue') : []);
      return ctx.workers.broadcast('vegetation.setup', { rules: { ...rules, keepOut } }).then(() => {
        // registering again replaces the layer: keep the handle of the new one for dispose()
        if (this._tiles.size) this._off = tiles.registerLayer(layer);
      });
    };
    this._unAnchors = events.on('landmarks:anchors', () => sendStatues());
    if (ctx.world.landmarks) await sendStatues();

    ctx.world.vegetation = this.api();
  },

  /** @returns {VegetationApi} */
  api() {
    const self = this;
    return {
      root: this.root,
      trees: this.trees,
      stats() {
        const t = self.trees.stats;
        return {
          tiles: self._tiles.size,
          trees: t.loaded,
          impostors: t.impostors,
          lod0: t.lod0,
          lod1: t.lod1,
          triangles: self.trees.triangles() + self.grass.triangles() + self.hedges.triangles() + self.baskets.triangles() + self.works.triangles(),
          works: self.works.tiles.size,
          lastFrame: self.trees.lastFrame,
          hedges: self.hedges.count,
          baskets: self.baskets.count,
          grass: self.grass ? self.grass.stats() : null,
          classifyMs: [...self._tiles.values()].reduce((a, e) => a + ((e.stats && e.stats.ms) || 0), 0),
          classifyMaxMs: [...self._tiles.values()].reduce((a, e) => Math.max(a, (e.stats && e.stats.ms) || 0), 0),
          season: seasonOf(self._day || 172),
          day: self._day,
        };
      },
      forEachTree(x, z, r, fn) {
        const r2 = r * r;
        const reach = r + self._ctx.city.tileSize;
        for (const e of self._tiles.values()) {
          if ((e.cx - x) ** 2 + (e.cz - z) ** 2 > reach * reach) continue;
          const a = e.trees;
          for (let o = 0; o < a.length; o += INSTANCE_STRIDE) {
            const dx = a[o] - x;
            const dz = a[o + 2] - z;
            if (dx * dx + dz * dz > r2) continue;
            fn(a[o], a[o + 1], a[o + 2], a[o + INST.H], a[o + INST.CR], SPECIES[a[o + INST.SPECIES] | 0].id, a[o + INST.FLAGS], a[o + INST.TRUNK]);
          }
        }
      },
      foliage(speciesId, day) {
        const i = SPECIES.findIndex((s) => s.id === speciesId);
        return foliage(i < 0 ? 0 : i, day === undefined ? self._day : day);
      },
    };
  },

  update(dt, ctx) {
    if (!this.trees) return;
    const env = ctx.env;
    const day = (env.dayOfYear || 172) + (env.time || 12) / 24;
    this._day = day;
    this.shared.uVegDay.value = day;
    this.species.update(day);
    if (this._changed) {
      this._changed = false;
      this.trees.tilesChanged();
      this.grass.tilesChanged();
      this.hedges.tilesChanged();
      this.baskets.tilesChanged();
      this.litter.tilesChanged();
    }
    const cam = ctx.camera.position;
    const snow = env.uniforms.uSnow ? env.uniforms.uSnow.value : 0;
    this.trees.update(this._tiles, cam, dt);
    const gy = ctx.world.ground ? ctx.world.ground.heightAt(cam.x, cam.z, cam.y) : 0;
    this.grass.update(this._tiles, cam, day, env, Number.isFinite(gy) ? gy : 0);
    this.hedges.update(this._tiles, cam, day, snow);
    this.works.update(cam, day, snow);
    this.ponds.update(dt, cam, day);
    // baskets hang on lamp posts: none while no system draws the posts (street.md §6.3)
    this.baskets.posts = ctx.world.lampPosts || null; // `has(x, z)`: a post stands there (src/world/lamps.js)
    this.baskets.update(this._tiles, cam, day);
    if (this.groundSeason) this.groundSeason.update(day);
    this.litter.update(dt, this._tiles, cam, leafLitter(day));
  },

  dispose() {
    if (this._unsub) this._unsub();
    if (this._unAnchors) this._unAnchors();
    if (this._off) this._off();
    if (this.trees) this.trees.dispose();
    if (this.grass) this.grass.dispose();
    if (this.hedges) this.hedges.dispose();
    if (this.baskets) this.baskets.dispose();
    if (this.works) this.works.dispose();
    if (this.ponds) this.ponds.dispose();
    if (this.litter) this.litter.dispose();
    if (this.root) this.root.removeFromParent();
    for (const t of [this.leaves, this.bark, this.species && this.species.texture]) if (t) t.dispose();
    if (this.impostors) this.impostors.target.dispose();
    if (this._ctx && this._ctx.world.vegetation) delete this._ctx.world.vegetation;
  },
};

/**
 * @typedef {Object} VegetationApi
 * @property {import('three').Group} root parent of every vegetation mesh
 * @property {TreeRenderer} trees
 * @property {() => Object} stats counts: tiles, trees loaded, impostors, LOD 0/1 instances, triangles, season
 * @property {(x: number, z: number, r: number, fn: (x: number, y: number, z: number, h: number, cr: number,
 *   species: string, flags: number, trunk: number) => void) => void} forEachTree the trees of the loaded tiles within r of (x, z)
 * @property {(speciesId: string, day?: number) => {fallen: number, grow: number, turned: number, flower: number}} foliage
 */
