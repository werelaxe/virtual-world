/**
 * System `roads`: what lies on the ground of the streets.
 *
 * The ground itself (asphalt, setts, slabs, lawns, kerb faces) is the `ground` tile layer and its shader
 * (src/world/geom/terrain.js, src/world/roads/groundShader.js). This system adds, per near tile, one decal mesh
 * built in a worker (src/world/roads/street.js): kerb stones and gutters, lane lines, zebras, stop lines,
 * arrows, tram rails in their paved bed, manhole covers, storm gratings, tactile paving, oil stains.
 *
 * Settings: `roads.detailDistance` (metres: where the layer has faded out) and `roads.density` (how many of
 * the small things are made), `roads.wear` (stains and chips on the paving: off, simple, full). `ctx.world.roads` = `{ material, stats() }`.
 */
import { meshFromData } from './meshdata.js';
import { DecalLevel, setupDecalMesh } from '../core/decal.js';
import { createStreetMaterial, gutterSeason } from './roads/streetShader.js';
import { cityGround } from './roads/cityGround.js';
import { GROUND_WEAR } from './roads/groundShader.js';

/** Values of the setting `roads.wear` as the ground shader takes them. */
const WEAR = { off: 0, simple: 1, full: 2 };

export default {
  id: 'roads',
  deps: ['tiles'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    const tiles = ctx.world.tiles;
    settings.define({
      key: 'roads.detailDistance',
      label: 'Дальность разметки и деталей дороги',
      description: 'До этого расстояния видны разметка, бордюрный камень, рельсы, люки и решётки',
      category: 'Графика',
      type: 'range',
      min: 100,
      max: 1200,
      step: 50,
      unit: 'м',
      default: 600,
      presets: { low: 200, medium: 350, high: 600, ultra: 900 },
    });
    settings.define({
      key: 'roads.density',
      label: 'Мелкие детали дороги',
      description: 'Количество люков, решёток, пятен и заплат на мостовой',
      category: 'Графика',
      type: 'range',
      min: 0,
      max: 1.5,
      step: 0.1,
      default: 1,
      presets: { low: 0.4, medium: 0.7, high: 1, ultra: 1.3 },
    });

    settings.define({
      key: 'roads.wear',
      label: 'Следы износа на мостовой',
      description: 'Старые пятна, следы высохших луж, сколы плит и заплаты под ногами',
      category: 'Графика',
      type: 'select',
      options: [
        { value: 'off', label: 'нет' },
        { value: 'simple', label: 'простые' },
        { value: 'full', label: 'подробные' },
      ],
      default: 'full',
      presets: { low: 'simple', medium: 'simple', high: 'full', ultra: 'full' },
    });
    GROUND_WEAR.value = WEAR[settings.get('roads.wear')] ?? 2;

    this._ctx = ctx;
    this._fade = { value: settings.get('roads.detailDistance') };
    this._density = settings.get('roads.density');
    this._meshes = new Set();
    this._timer = 0;
    this._stats = { tiles: 0, triangles: 0 };
    this._season = { value: gutterSeason(ctx.env.dayOfYear) };
    this.material = createStreetMaterial({ uniforms: ctx.env.uniforms, fade: this._fade, season: this._season });

    await ctx.workers.broadcast('roads.setup', {
      tileSize: ctx.city.tileSize,
      curbHeight: ctx.city.curbHeight,
      special: cityGround(ctx.city.id).ground,
    });

    const self = this;
    const layer = {
      id: 'roads',
      lods: ['near'],
      async build(tile, lod, env) {
        if (!tile.bytes) return null;
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call(
          'roads.build',
          { bytes, i: tile.i, j: tile.j, density: self._density },
          { transfer: [bytes.buffer], priority: env.priority, signal: env.signal },
        );
        if (!res || !res.mesh) return null;
        const mesh = setupDecalMesh(meshFromData(res.mesh, self.material, { name: 'street' }), DecalLevel.PATCH);
        const T = ctx.city.tileSize;
        mesh.userData.cx = (tile.i + 0.5) * T;
        mesh.userData.cz = -(tile.j + 0.5) * T;
        self._meshes.add(mesh);
        self._stats.triangles += res.mesh.triangles;
        return mesh;
      },
      dispose(object) {
        if (self._meshes.delete(object)) self._stats.triangles -= object.geometry.userData.triangles || 0;
        object.geometry.dispose();
      },
    };
    this._off = tiles.registerLayer(layer);
    this._unsub = events.on('settings:changed', (e) => {
      if (e.key === 'roads.detailDistance') this._fade.value = e.value;
      else if (e.key === 'roads.wear') GROUND_WEAR.value = WEAR[e.value] ?? 2;
      else if (e.key === 'roads.density' && e.value !== this._density) {
        this._density = e.value;
        tiles.registerLayer(layer); // registering again rebuilds the tiles that are shown
      }
    });
    ctx.world.roads = { material: this.material, stats: () => ({ tiles: this._meshes.size, triangles: this._stats.triangles }) };
  },

  update(dt, ctx) {
    // A tile wholly beyond the fade distance is not drawn at all.
    this._timer -= dt;
    if (this._timer > 0) return;
    this._timer = 0.25;
    gutterSeason(ctx.env.dayOfYear, this._season.value);
    const cam = ctx.camera.position;
    const reach = this._fade.value + ctx.city.tileSize * 0.75;
    for (const m of this._meshes) {
      const dx = m.userData.cx - cam.x;
      const dz = m.userData.cz - cam.z;
      m.visible = dx * dx + dz * dz < reach * reach;
    }
  },

  dispose() {
    if (this._unsub) this._unsub();
    if (this._off) this._off();
    if (this.material) this.material.dispose();
    if (this._ctx && this._ctx.world.roads) delete this._ctx.world.roads;
  },
};
