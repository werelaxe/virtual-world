/**
 * Signage (system `signage`, `ctx.world.signage`): everything written on or hung from the walls — address plates
 * of every addressed building (the navy arched pair, the Leningrad lantern, Soviet enamel, district and owner's
 * plates), street-name plates at corners, shop and cafe signs from the Poi data (separate letters in the sign band,
 * boards, painted fascias, neon survivors), bracket signs and pharmacy crosses, awnings, memorial and heritage
 * plaques, the wartime inscription on Nevsky 14, metro signs, flag brackets and holiday flags, hydrant plates,
 * intercoms and stair plates in the yards, and what stands at a shop door (signage/shopfront.js: the hours on the
 * door or on a plate, the card «Открыто»/«Закрыто» and the light sign that follow the hours of the shop, «24 часа»,
 * menu cases, words on the glass, mats, tubs, lanterns, boards on the pavement, roller shutters after closing).
 * Rules: docs/style/street.md 2-5 (4.5.1 for the shop doors), 10.5, 10.14.
 *
 * Per near tile two meshes: one merged body (plates, boards, brackets...) and one instanced list of glyph quads
 * on a shared signed-distance-field atlas drawn at start from the system fonts. Both are built in a worker
 * (`signage.tile`), both fade out with distance (setting `signage.distance`); `signage.density` scales the
 * optional things. Stair plates, intercoms and service plates come last in both meshes, quarter by quarter, and
 * the length of the draw takes them in only within `closeDistance` (a third of the draw distance) of their quarter,
 * so they cost triangles near the camera and no draw call of their own. After dark every shop window of the tiles in range adds a point
 * source to the lamp light (`ctx.world.lampLight.addSource`, when the lamps system runs): the warm band its
 * light throws on the pavement (life.md 10.3, facade/hours.js `spillLight`).
 *
 * ## Writing your own lettering with the atlas
 *
 *     const sg = ctx.world.signage;
 *     await sg.ready;                                      // the atlas exists
 *     const mesh = sg.makeText('ВХОД', { cap: 0.12, color: '#1F6B3A', face: sg.FACE.sansBold, align: 'center' });
 *     mesh.position.set(x, y, z); mesh.rotation.y = a;   // text in the local x-y plane, facing +z
 *     scene.add(mesh); ... mesh.geometry.dispose();       // the material is shared: do not dispose it
 *
 * For text built in a worker: import `layout`/`fitLine` (signage/text.js) and `GlyphWriter` (signage/writer.js),
 * get the metrics from `sg.metrics`, and turn the writer's data into a mesh with `sg.glyphMesh(data)`.
 *
 * `sg.items(key)` lists what hangs on tile `key` (`{k, id, x, y, z, t, nx?, nz?}`, tile-local; `k` the kind:
 * plate, name, sign, bracket, awning, plaque, heritage, blockade, metro, flag, hydrant, stair, panel; `t` the text;
 * `nx, nz` the outward facing of the wall; ids are OSM building ids, `poi:<tile>:<index>` for Poi signs,
 * `inv:<building>:<u>` for signs without a Poi, `prop:<tile>:<index>` for props), `sg.itemsNear(x, z, r)` searches
 * the shown tiles in world coordinates.
 */
import { buildAtlas, defaultMetrics, FACE, ICONS } from './signage/glyphs.js';
import { layout, fitLine } from './signage/text.js';
import { GlyphWriter, Frame, hex, SPILL_STRIDE } from './signage/writer.js';
import { makeUniforms, makeBodyMaterial, makeGlyphMaterial, makeAtlasTexture, bodyMesh, glyphMesh } from './signage/material.js';
import { shopHour, shopLamp, shopOn, spillLight, SPILL_R } from './facade/hours.js';
import { Group, Vector2 } from 'three';

/** Holidays with flags on the facades (street.md 5.4): day of year ranges, non-leap year. */
const HOLIDAYS = [[121, 129], [147, 147], [163, 163], [308, 308]];
/** @param {number} day day of the year */
function isHoliday(day) {
  const d = Number.isFinite(day) ? day : 172;
  for (const [a, b] of HOLIDAYS) if (d >= a && d <= b) return true;
  return false;
}
/** The warm months, May to September: awnings open by day, flowers stand in the tubs at the shop doors. */
function isSummer(day) {
  const d = Number.isFinite(day) ? day : 172;
  return d >= 121 && d <= 273;
}
const sys = {
  id: 'signage',
  deps: ['tiles', 'landmarks'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    const tiles = ctx.world.tiles;
    settings.define({
      key: 'signage.distance',
      label: 'Дальность табличек и вывесок',
      description: 'До какого расстояния видны адресные таблички, вывески, мемориальные доски и флаги',
      category: 'Графика',
      type: 'range',
      min: 40,
      max: 300,
      step: 10,
      unit: 'м',
      default: 150,
      presets: { low: 60, medium: 100, high: 150, ultra: 250 },
    });
    settings.define({
      key: 'signage.density',
      label: 'Доля необязательных вывесок',
      description: 'Сколько вешать того, чего нет в данных: вывески без точки на карте, консоли, маркизы, флаги, охранные доски, таблички во дворах',
      category: 'Графика',
      type: 'range',
      min: 0,
      max: 1,
      step: 0.05,
      default: 1,
      presets: { low: 0.4, medium: 0.7, high: 1, ultra: 1 },
    });

    this._ctx = ctx;
    this._density = settings.get('signage.density');
    this._holiday = isHoliday(ctx.env.dayOfYear);
    this._summer = isSummer(ctx.env.dayOfYear);
    this._meshes = new Set();
    this._items = new Map();
    this._timer = 0;
    this._stats = { tiles: 0, triangles: 0, glyphs: 0, ms: 0, builds: 0, counts: {} };
    this.U = makeUniforms(ctx.env.uniforms);
    this._setDistance(settings.get('signage.distance'));

    // The atlas: drawn in a worker with OffscreenCanvas, on the main thread when that fails.
    const t0 = performance.now();
    let atlas = null;
    try {
      atlas = await ctx.workers.call('signage.atlas', {}, { priority: 100 });
      this._atlasWhere = 'worker';
    } catch (err) {
      console.warn('signage: atlas in a worker failed, drawing it here', err && err.message);
      try {
        atlas = buildAtlas((w, h) => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          return c;
        });
        this._atlasWhere = 'main';
      } catch (err2) {
        console.warn('signage: no atlas', err2 && err2.message);
        atlas = { metrics: defaultMetrics(), data: new Uint8Array(defaultMetrics().width * defaultMetrics().height) };
        this._atlasWhere = 'none';
      }
    }
    this._atlasMs = Math.round(performance.now() - t0);
    this.metrics = atlas.metrics;
    this.texture = makeAtlasTexture(atlas);
    this.U.uSigAtlas.value = this.texture;
    this.U.uSigAtlasInfo.value.set(this.metrics.cols, this.metrics.cell / this.metrics.width, this.metrics.cell / this.metrics.height);
    this.bodyMaterial = makeBodyMaterial(this.U);
    this.glyphMaterial = makeGlyphMaterial(this.U);
    this._plainGlyphMaterial = null;

    await ctx.workers.broadcast('signage.setup', { metrics: this.metrics, style: ctx.city.style, tileSize: ctx.city.tileSize });

    const self = this;
    const T = ctx.city.tileSize;
    const layer = {
      id: 'signage',
      lods: ['near'],
      async build(tile, lod, env) {
        if (!tile.bytes) return null;
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call(
          'signage.tile',
          { bytes, i: tile.i, j: tile.j, density: self._density, holiday: self._holiday, summer: self._summer },
          { transfer: [bytes.buffer], priority: env.priority - 1, signal: env.signal },
        );
        if (!res || (!res.body && !res.glyphs)) return null;
        const group = new Group();
        group.name = 'signage';
        group.matrixAutoUpdate = false;
        let tris = 0;
        let glyphs = 0;
        // Small things (stair plates, intercoms, service plates) come after the far-reading ones in both meshes,
        // quarter by quarter; the length of the draw shows them only close by (`_show`).
        const close = { body: null, be: null, glyph: null, ge: null, x0: tile.i * T, z1: -tile.j * T };
        if (res.body) {
          close.body = bodyMesh(res.body, self.bodyMaterial);
          close.be = res.body.ends || null;
          group.add(close.body);
          tris = res.body.triangles;
        }
        if (res.glyphs) {
          close.glyph = glyphMesh(res.glyphs, self.glyphMaterial);
          close.ge = res.glyphs.ends || null;
          group.add(close.glyph);
          glyphs = res.glyphs.count;
        }
        for (const c of group.children) c.updateMatrix();
        group.userData = { cx: (tile.i + 0.5) * T, cz: -(tile.j + 0.5) * T, tris, glyphs, key: tile.key, counts: res.stats, close };
        group.userData.reflectionReach = 150; // water/reflection.js: flat on the walls, mirrored only from near tiles
        if (res.spill && res.spill.length) {
          group.userData.spill = res.spill;
          group.userData.ox = tile.origin.x;
          group.userData.oz = tile.origin.z;
          group.userData.spillH = null;
        }
        self._items.set(tile.key, res.items || []);
        self._meshes.add(group);
        self._stats.triangles += tris;
        self._stats.glyphs += glyphs;
        self._stats.ms += res.ms || 0;
        self._stats.builds++;
        for (const k in res.stats) if (typeof res.stats[k] === 'number') self._stats.counts[k] = (self._stats.counts[k] || 0) + res.stats[k];
        self._show(group, ctx.camera.position);
        return group;
      },
      dispose(object) {
        self._spillDrop(object);
        if (self._meshes.delete(object)) {
          self._stats.triangles -= object.userData.tris || 0;
          self._stats.glyphs -= object.userData.glyphs || 0;
          const cs = object.userData.counts || {};
          for (const k in cs) if (typeof cs[k] === 'number' && self._stats.counts[k] !== undefined) self._stats.counts[k] -= cs[k];
          if (self._items.get(object.userData.key)) self._items.delete(object.userData.key);
        }
        object.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
        });
      },
    };
    this._layer = layer;
    this._off = tiles.registerLayer(layer);
    this._unsub = events.on('settings:changed', (e) => {
      if (e.key === 'signage.distance') this._setDistance(e.value);
      else if (e.key === 'signage.density' && e.value !== this._density) {
        this._density = e.value;
        tiles.registerLayer(layer); // registering again rebuilds the tiles that are shown
      }
    });

    this.ready = Promise.resolve(true);
    ctx.world.signage = this._api();
  },

  _setDistance(d) {
    const D = Math.max(20, Number(d) || 150);
    this._distance = D;
    // stair plates, intercoms and service plates are a few pixels beyond this
    this._closeDistance = Math.min(D, Math.max(30, D * 0.35));
    this.U.uSigFade.value.set(D * 0.75, D);
    this.U.uSigFadeClose.value.set(this._closeDistance * 0.7, this._closeDistance);
  },

  /**
   * Visibility of a tile's group for camera position `cam`, and how much of its meshes is drawn: the far-reading
   * part, and the close part up to the last quarter of the tile within the close distance.
   */
  _show(group, cam) {
    const on = this._near(group, cam);
    group.visible = on;
    if (!on) return;
    const c = group.userData.close;
    if (!c) return;
    const r = this._closeDistance;
    const h = this._ctx.city.tileSize / 2;
    let last = -1;
    for (let q = 0; q < 4; q++) {
      const x0 = c.x0 + (q & 1 ? h : 0);
      const z1 = c.z1 - (q & 2 ? h : 0);
      const dx = Math.max(x0 - cam.x, 0, cam.x - x0 - h);
      const dz = Math.max(z1 - h - cam.z, 0, cam.z - z1);
      if (dx * dx + dz * dz < r * r) last = q;
    }
    if (c.body && c.be) {
      const n = c.be[last + 1];
      c.body.geometry.drawRange.count = n;
      c.body.visible = n > 0; // a draw of nothing still costs a draw call
    }
    if (c.glyph && c.ge) {
      const n = c.ge[last + 1];
      c.glyph.geometry.instanceCount = n;
      c.glyph.visible = n > 0;
    }
  },

  _near(group, cam) {
    // distance to the tile's square (and 12 m for walls that run past its edge): beyond the draw distance the
    // material has faded everything out, so the tile would cost its draw calls for nothing
    const h = this._ctx.city.tileSize / 2 + 12;
    const dx = Math.max(Math.abs(group.userData.cx - cam.x) - h, 0);
    const dz = Math.max(Math.abs(group.userData.cz - cam.z) - h, 0);
    const dy = Math.max(cam.y - 30, 0); // from the air: over the roofs
    const D = this._distance;
    return dx * dx + dz * dz + dy * dy < D * D;
  },

  update(dt, ctx) {
    const env = ctx.env;
    // awnings open by day from May to September; flags on the holidays
    const day = env.dayOfYear || 172;
    const summer = isSummer(day);
    const target = summer && (env.night || 0) < 0.5 ? 1 : 0;
    this.U.uSigAwning.value = target;
    const hol = isHoliday(day);
    this.U.uSigFlags.value = hol ? 1 : 0;
    if (hol !== this._holiday || summer !== this._summer) {
      // the flags of ordinary houses are only built for the holidays, the flowers in the tubs at the shop doors for
      // the warm months: build the shown tiles again
      this._holiday = hol;
      this._summer = summer;
      ctx.world.tiles.registerLayer(this._layer);
    }
    this._timer -= dt;
    if (this._timer > 0) return;
    this._timer = 0.25;
    const cam = ctx.camera.position;
    for (const g of this._meshes) this._show(g, cam);
    this._spillUpdate(ctx);
  },

  /** Shop spill lights of the shown tiles, each at the light of its shop now (facade/hours.js `spillLight`). */
  _spillUpdate(ctx) {
    const LL = ctx.world.lampLight || null;
    if (LL !== this._spillLL) {
      // the lamp light came, went or was made again: its sources went with it
      for (const g of this._meshes) if (g.userData.spillH) g.userData.spillH = null;
      this._spillLL = LL;
    }
    // the hour in steps of two minutes; none before the lamps have come on
    const hour = Math.round(shopHour(ctx.env.time) * 30) / 30;
    const on = (ctx.env.lampsOn || 0) > 0.01;
    let n = 0;
    for (const g of this._meshes) {
      const u = g.userData;
      if (!u.spill) continue;
      const want = LL && on && g.visible;
      if (!want) {
        this._spillDrop(g);
        continue;
      }
      const s = u.spill;
      if (!u.spillH) {
        u.spillH = [];
        for (let k = 0; k < s.length; k += SPILL_STRIDE) {
          u.spillH.push(LL.addSource({ x: u.ox + s[k], y: s[k + 1], z: u.oz + s[k + 2], color: shopLamp(s[k + 4] & 15, s[k + 5]), radius: SPILL_R, intensity: 0 }));
        }
        u.spillHour = -1;
      }
      if (u.spillHour !== hour) {
        for (let k = 0, o = 0; k < u.spillH.length; k++, o += SPILL_STRIDE) {
          const light = shopOn(s[o + 4] & 15, s[o + 5], hour, s[o + 4] & 16 ? 1 : 0);
          const I = spillLight(s[o + 3], light);
          if (u.spillH[k].p.intensity !== I) u.spillH[k].update({ intensity: I });
        }
        u.spillHour = hour;
      }
      n += u.spillH.length;
    }
    this._stats.spill = n;
  },

  _spillDrop(g) {
    const u = g && g.userData;
    if (!u || !u.spillH) return;
    for (const h of u.spillH) h.remove();
    u.spillH = null;
  },

  dispose() {
    if (this._unsub) this._unsub();
    if (this._meshes) for (const g of this._meshes) this._spillDrop(g);
    if (this._off) this._off();
    if (this.bodyMaterial) this.bodyMaterial.dispose();
    if (this.glyphMaterial) this.glyphMaterial.dispose();
    if (this._plainGlyphMaterial) this._plainGlyphMaterial.dispose();
    if (this.texture) this.texture.dispose();
    if (this._ctx && this._ctx.world.signage) delete this._ctx.world.signage;
  },

  /** The public object at `ctx.world.signage`. */
  _api() {
    const self = this;
    return {
      FACE,
      ICONS,
      ready: this.ready,
      get metrics() {
        return self.metrics;
      },
      get texture() {
        return self.texture;
      },
      get glyphMaterial() {
        return self.glyphMaterial;
      },
      /** Lay out a line on the atlas (see signage/text.js `layout`). */
      layout: (text, opts) => layout(self.metrics, text, opts),
      /** Lay out a line that must fit `maxW` (see signage/text.js `fitLine`); null when it cannot. */
      fitLine: (text, opts) => fitLine(self.metrics, text, opts),
      /**
       * A mesh of one line of text in its own frame: x right, y up, facing +z, baseline at y = 0.
       * @param {string} text
       * @param {{cap?: number, face?: number, color?: string|number[], align?: 'left'|'center'|'right',
       *   maxW?: number, lit?: number, fade?: boolean, depth?: number, layers?: number, side?: string|number[]}} [o]
       *   `lit`: light class of writer.js `LIT` (1 lit after dark, 2 always); `fade: false` keeps the text at every
       *   distance (it uses its own material then)
       * @returns {import('three').Mesh|null}
       */
      makeText(text, o = {}) {
        const cap = o.cap || 0.1;
        const face = o.face === undefined ? FACE.sansBold : o.face;
        const l = o.maxW ? fitLine(self.metrics, text, { face, cap, maxW: o.maxW, minCap: cap * 0.5 }) : layout(self.metrics, text, { face, cap });
        if (!l || !l.cells.length) return null;
        const gw = new GlyphWriter(self.metrics);
        const a = o.align === 'center' ? -l.w / 2 : o.align === 'right' ? -l.w : 0;
        const col = typeof o.color === 'string' ? hex(o.color) : o.color || [240, 240, 236];
        const side = typeof o.side === 'string' ? hex(o.side) : o.side;
        gw.line(new Frame([0, 0, 0], [1, 0, 0], [0, 0, 1]), l, a, 0, 0, { col, lit: o.lit || 0, layers: o.layers, depth: o.depth, side });
        return glyphMesh(gw.data(), o.fade === false ? self._plainMaterial() : self.glyphMaterial);
      },
      /** A glyph mesh from a `GlyphWriter`'s data (built anywhere, e.g. in a worker). */
      glyphMesh: (data, opts = {}) => glyphMesh(data, opts.fade === false ? self._plainMaterial() : self.glyphMaterial),
      /** What hangs on a tile: `[{k, id, x, y, z, t, nx?, nz?}]`, tile-local. */
      items: (key) => self._items.get(key) || [],
      /** Items within `r` metres of world point (x, z), with world positions. */
      itemsNear(x, z, r = 20) {
        const T = self._ctx.city.tileSize;
        const out = [];
        for (const [key, list] of self._items) {
          const [i, j] = key.split('_').map(Number);
          const ox = i * T;
          const oz = -j * T;
          if (x < ox - r || x > ox + T + r || z > oz + r || z < oz - T - r) continue;
          for (const it of list) {
            const wx = ox + it.x;
            const wz = oz + it.z;
            if ((wx - x) ** 2 + (wz - z) ** 2 <= r * r) out.push({ ...it, x: wx, z: wz, tile: key });
          }
        }
        return out;
      },
      /** Counters: tiles, triangles, glyph instances, what was placed, atlas size and time. */
      stats() {
        return {
          tiles: self._meshes.size,
          drawCalls: [...self._meshes].reduce((s, g) => {
            if (!g.visible) return s;
            let n = 0;
            g.traverseVisible((o) => {
              if (o.isMesh) n++;
            });
            return s + n;
          }, 0),
          triangles: self._stats.triangles,
          glyphs: self._stats.glyphs,
          glyphTriangles: self._stats.glyphs * 2,
          workerMsPerTile: self._stats.builds ? Math.round(self._stats.ms / self._stats.builds) : 0,
          counts: { ...self._stats.counts },
          atlas: { width: self.metrics.width, height: self.metrics.height, bytes: self.metrics.width * self.metrics.height, gpuBytesWithMips: Math.round(self.metrics.width * self.metrics.height * 4 / 3), ms: self._atlasMs, where: self._atlasWhere },
          distance: self._distance,
          density: self._density,
        };
      },
    };
  },

  _plainMaterial() {
    if (!this._plainGlyphMaterial) {
      const far = { value: new Vector2(1e6, 1e6 + 10) };
      this._plainGlyphMaterial = makeGlyphMaterial({ ...this.U, uSigFade: far, uSigFadeClose: far });
    }
    return this._plainGlyphMaterial;
  },
};

export default sys;
