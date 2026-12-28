/**
 * Water (system `water`, `ctx.world.water`): the Neva, the small rivers and the canals.
 *
 * One plane at `city.waterLevel` covers the whole city; land, roadway and embankment walls of the tiles stand
 * above it and hide it, and the shore field (water/field.js, computed once from `overview.png`) cuts it away
 * over land where no tile is loaded. So water costs one draw call however far one sees, and it is the same
 * surface to the horizon. The placeholder `water` layer of the tile system is switched off.
 *
 * The look is in water/material.js; this file feeds it: wind, ice by the day of the year, the planar
 * reflection of the banks (water/reflection.js; rendered only while an occlusion query around a probe draw says
 * that some water within reach shows on the screen, `w.seen`), boat wakes (water/wakes.js, near by water/kelvin.js).
 *
 * ```js
 * const w = ctx.world.water;
 * w.level;                      // world y of still water
 * w.isWater(x, z);              // exact where tiles are loaded, from the shore field elsewhere
 * w.kindAt(x, z);               // 'river' | 'canal' | 'pond' | ... | null
 * w.shoreDistanceAt(x, z);      // metres to the nearest bank, positive on water (about 3 m accurate, <= 118)
 * w.opennessAt(x, z);           // 0 narrow canal .. 1 open river: how much swell there is
 * w.heightAt(x, z);             // surface height with waves, for things that float
 * w.frozenAt(x, z);             // true when ice carries there (winter)
 * w.addWake(x, z, { width, speed, strength });   // call every 2-4 m of a boat's way: the trail seen from afar
 * w.wakeTrail(id, x, z, dx, dz, { length, beam, speed, strength });  // every frame within w.wakeReach: the waves
 * ```
 * The embankments (granite walls, parapets, railings, descents) are registered from here as tile layers:
 * see src/world/embankments/index.js.
 */
import {
  Mesh,
  BufferGeometry,
  BufferAttribute,
  DataTexture,
  RGFormat,
  RGBAFormat,
  RedFormat,
  NearestFilter,
  UnsignedByteType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  ClampToEdgeWrapping,
  Sphere,
  Vector2,
  Vector3,
} from 'three';
import { createWaterMaterial, createWaterProbeMaterial, setWaterFeatures } from './water/material.js';
import { LampColumns } from './water/lampColumns.js';
import { makeWaveData, waveHeight } from './water/waves.js';
import { fieldShoreDistance, fieldFetch } from './water/field.js';
import { WaterReflection, WaterVisibility } from './water/reflection.js';
import { Wakes } from './water/wakes.js';
import { Kelvin, kelvinReach } from './water/kelvin.js';
import { iceForDay } from './water/ice.js';
import { leafLitter } from './vegetation/species.js';
import { WATER_KINDS } from './geom/terrain.js';

/** Margin of the water plane around the city rectangle, metres: the camera's far plane (25 km) from the edge. */
const MARGIN = 25000;
/** Above this height over the water the planar reflection is not rendered (it fades out below it). */
const REFLECTION_CEILING = 260;
/**
 * The reflection is drawn on while water was seen within this many seconds, so that it does not blink off
 * between two cars or at the edge of the view.
 */
const REFLECTION_HOLD = 1.5;
/** Share of the picture water must fill to be worth a mirror (some 20 x 20 pixels of a 960 x 540 frame). */
const MIRROR_SHARE = 0.0008;
const _size = new Vector2();

function defineSettings(settings) {
  settings.define({
    key: 'water.detail',
    label: 'Детальные волны',
    description: 'Мелкая рябь и второй слой волн на воде',
    category: 'Вода',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  settings.define({
    key: 'water.reflections',
    label: 'Отражения города в воде',
    description: 'Набережные, мосты и дома отражаются в воде. Заметно нагружает видеокарту',
    category: 'Вода',
    type: 'bool',
    default: true,
    presets: { low: false, medium: false, high: true, ultra: true },
  });
  settings.define({
    key: 'water.reflectionScale',
    label: 'Чёткость отражений',
    category: 'Вода',
    type: 'range',
    min: 0.25,
    max: 1,
    step: 0.05,
    default: 0.5,
    presets: { low: 0.35, medium: 0.4, high: 0.5, ultra: 0.75 },
  });
  settings.define({
    key: 'water.reflectionDistance',
    label: 'Дальность отражений',
    description: 'Дома дальше этого расстояния в воде не отражаются',
    category: 'Вода',
    type: 'range',
    min: 100,
    max: 1500,
    step: 50,
    unit: 'м',
    // tiles are tested by their nearest edge, so 300 m mirrors houses up to 300-550 m off; from the pavement the
    // houses beyond fill a few pixels at the far end of the water (the tall landmarks stay: landmarks.js)
    default: 300,
    presets: { low: 200, medium: 250, high: 300, ultra: 800 },
  });
  settings.define({
    key: 'water.wakeWaves',
    label: 'Волны от катеров',
    description: 'Настоящий след вблизи: усы волн за кормой, отражённые от гранита',
    category: 'Вода',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  settings.define({
    key: 'water.ice',
    label: 'Лёд на реках и каналах',
    description: 'По календарю: ледостав с конца ноября, ледоход в апреле',
    category: 'Вода',
    type: 'select',
    options: [
      { value: 'auto', label: 'По календарю' },
      { value: 'on', label: 'Всегда' },
      { value: 'off', label: 'Никогда' },
    ],
    default: 'auto',
  });
}

/** A flat grid in the plane y = 0 over a rectangle of world x, z. */
function gridGeometry(minX, minZ, maxX, maxZ, nx, nz) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  let o = 0;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      pos[o++] = minX + ((maxX - minX) * i) / nx;
      pos[o++] = 0;
      pos[o++] = minZ + ((maxZ - minZ) * j) / nz;
    }
  }
  const idx = new Uint16Array(nx * nz * 6);
  o = 0;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      idx[o++] = a;
      idx[o++] = c;
      idx[o++] = b;
      idx[o++] = b;
      idx[o++] = c;
      idx[o++] = d;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.boundingSphere = new Sphere(new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2), Math.hypot(maxX - minX, maxZ - minZ) / 2);
  return g;
}

class Water {
  /** @param {import('../core/engine.js').Ctx} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    const city = ctx.city;
    /** World y of still water. */
    this.level = city.waterLevel;
    /** Ice cover 0..1 (0 open water, 1 midwinter). */
    this.ice = 0;
    /** Current of the open river, m/s in world x, z (the Neva runs west to the gulf, life.md 9.10). */
    this.flow = { x: -0.45, z: 0.05 };
    /** The shore field once it is loaded: `{ data, width, height, minE, maxN, pixel }`, else null. */
    this.field = null;
    this._off = [];
    this._surf = { type: 'none', y: 0, surface: null, bridge: 0, water: false, loaded: false };

    const waves = new DataTexture(makeWaveData(256), 256, 256, RGBAFormat, UnsignedByteType);
    waves.name = 'water-waves';
    waves.wrapS = waves.wrapT = RepeatWrapping;
    waves.minFilter = LinearMipmapLinearFilter;
    waves.magFilter = LinearFilter;
    waves.generateMipmaps = true;
    waves.anisotropy = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy());
    waves.needsUpdate = true;
    this._waves = waves;

    // Until the field arrives: a 1x1 texture that says "open water".
    const blank = new DataTexture(new Uint8Array([255, 255]), 1, 1, RGFormat, UnsignedByteType);
    blank.needsUpdate = true;
    this._fieldTex = blank;

    /** The surface material (a ShaderMaterial; see water/material.js for its uniforms). */
    this.material = createWaterMaterial(ctx, { waves, field: blank, level: this.level });
    const ov = (city.manifest && city.manifest.overview) || null;
    const b = ov || { minE: -5000, minN: -5000, maxE: 5000, maxN: 5000 };
    const geom = gridGeometry(b.minE - MARGIN, -(b.maxN + MARGIN), b.maxE + MARGIN, -(b.minN - MARGIN), 40, 40);
    /** The water plane. */
    this.mesh = new Mesh(geom, this.material);
    this.mesh.name = 'water';
    this.mesh.position.y = this.level;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();
    // After the opaque city: most of the plane is hidden behind it and never shaded.
    this.mesh.renderOrder = 50;
    this.mesh.userData.noWaterReflection = true;
    ctx.scene.add(this.mesh);

    /** Planar reflection pass; `reflection.stats` has the cost of the last pass. */
    this.reflection = new WaterReflection(ctx, this.level);
    this._reflWanted = false;
    this._reflFade = 0;
    this.mesh.onBeforeRender = (renderer, scene, camera) => {
      if (!this._reflWanted || camera !== ctx.camera) return;
      this._reflWanted = false;
      this.reflection.render(renderer, scene, camera, this.mesh);
    };
    /** Whether water showed in the main pass lately: an occlusion query around the probe (water/material.js). */
    this.seen = new WaterVisibility();
    this.probe = new Mesh(geom, createWaterProbeMaterial(this.material));
    this.probe.name = 'water-probe';
    this.probe.position.y = this.level;
    this.probe.frustumCulled = false;
    this.probe.matrixAutoUpdate = false;
    this.probe.updateMatrix();
    this.probe.renderOrder = 51; // right after the water, still in the opaque list
    this.probe.userData.noWaterReflection = true;
    this.probe.onBeforeRender = (renderer, scene, camera) => {
      if (camera === ctx.camera) this.seen.begin(renderer);
    };
    this.probe.onAfterRender = (renderer, scene, camera) => {
      if (camera === ctx.camera) this.seen.end();
    };
    ctx.scene.add(this.probe);

    this.wakes = new Wakes(ctx.env.uniforms);
    this.kelvin = new Kelvin(ctx.env.uniforms, { bank: (x, z) => (this.field ? fieldShoreDistance(this.field, x, z) : 1e3) });
    this._ownLamps = !ctx.env.uniforms.uLampsOn;
    /** The lamps by the water, for their columns on it. */
    this.columns = new LampColumns();
    this.material.uniforms.uLampCols.value = this.columns.texture;
    this._shoreAt = (x, z) => fieldShoreDistance(this.field, x, z);
    this._setupTileMask();
    this._applySettings();
    /** Resolves with the shore field (or null when it cannot be made). */
    this.fieldReady = this._loadField(ov);
  }

  /**
   * One texel per tile of the city: 255 where the tile is shown (near or mid). The overview draws bridge decks
   * as land, so the shore field alone would cut the water away under every bridge; inside shown tiles the
   * ground meshes hide the water wherever there is land, and the plane is never cut there.
   */
  _setupTileMask() {
    const r = this.ctx.city.tileRange;
    const T = this.ctx.city.tileSize;
    const nx = Math.max(1, r.iMax - r.iMin + 1);
    const ny = Math.max(1, r.jMax - r.jMin + 1);
    const data = new Uint8Array(nx * ny);
    const tex = new DataTexture(data, nx, ny, RedFormat, UnsignedByteType);
    tex.name = 'water-tile-mask';
    tex.unpackAlignment = 1;
    tex.minFilter = NearestFilter;
    tex.magFilter = NearestFilter;
    tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
    tex.needsUpdate = true;
    this._mask = { tex, data, nx, ny, iMin: r.iMin, jMin: r.jMin };
    const u = this.material.uniforms;
    u.uTileMask.value = tex;
    u.uTileRect.value.set(r.iMin, r.jMin, nx, ny);
    u.uTileSize.value = T;
    const set = (i, j, v) => {
      const m = this._mask;
      const x = i - m.iMin;
      const y = j - m.jMin;
      if (x < 0 || y < 0 || x >= m.nx || y >= m.ny) return;
      if (m.data[y * m.nx + x] === v) return;
      m.data[y * m.nx + x] = v;
      m.tex.needsUpdate = true;
    };
    const ev = this.ctx.events;
    this._off.push(ev.on('tile:loaded', (e) => set(e.i, e.j, 255)));
    this._off.push(ev.on('tile:unloaded', (e) => { if (!e.nextLod) set(e.i, e.j, 0); }));
    const tiles = this.ctx.world.tiles;
    if (tiles && tiles.forEach) tiles.forEach((t) => { if (t.lod) set(t.i, t.j, 255); });
  }

  _applySettings() {
    const s = this.ctx.settings;
    this._detail = !!s.get('water.detail');
    this._wakeWaves = !!s.get('water.wakeWaves');
    this._reflections = !!s.get('water.reflections');
    this.reflection.scale = s.get('water.reflectionScale');
    this.reflection.distance = s.get('water.reflectionDistance');
    this.probe.visible = this._reflections;
    if (!this._reflections) this.seen.visible = true;
    this._iceMode = s.get('water.ice');
    this._features();
  }

  _features() {
    setWaterFeatures(this.material, { detail: this._detail, reflection: this._reflections, ice: this.ice > 0.001 });
  }

  _loadField(ov) {
    const ctx = this.ctx;
    if (!ov || !ov.file) return Promise.resolve(null);
    const url = new URL(ctx.city.dataUrl(ov.file), globalThis.location ? globalThis.location.href : undefined).href;
    const p = ctx.workers.call('waterfront.field', { url }).then((res) => {
      if (this._disposed) return null;
      const pixel = (ov.maxE - ov.minE) / res.width;
      this.field = { data: res.data, width: res.width, height: res.height, minE: ov.minE, maxN: ov.maxN, pixel };
      const tex = new DataTexture(res.data, res.width, res.height, RGFormat, UnsignedByteType);
      tex.name = 'water-field';
      tex.unpackAlignment = 1;
      tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
      tex.minFilter = LinearMipmapLinearFilter;
      tex.magFilter = LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      const u = this.material.uniforms;
      u.uField.value = tex;
      u.uFieldRect.value.set(ov.minE, -ov.maxN, 1 / (ov.maxE - ov.minE), 1 / (ov.maxN - ov.minN));
      u.uFieldPixel.value = pixel;
      u.uFieldOn.value = 1;
      this._fieldTex.dispose();
      this._fieldTex = tex;
      return this.field;
    });
    return ctx.engine.busy.track(p, 'water field').catch((err) => {
      console.warn('[water] shore field failed:', err);
      return null;
    });
  }

  /* ------------------------------------------------------------------------------------------ queries */

  /**
   * Is there water at this point (under a bridge too)? Exact inside loaded tiles, from the shore field
   * (2.75 m pixels) elsewhere.
   * @param {number} x world x @param {number} z world z
   */
  isWater(x, z) {
    const g = this.ctx.world.ground;
    if (g && typeof g.hasGround === 'function' && g.hasGround(x, z)) {
      const s = g.surfaceAt(x, z, undefined, this._surf);
      if (s.loaded) return s.water;
    }
    return this.field ? fieldShoreDistance(this.field, x, z) > 0 : false;
  }

  /**
   * Kind of the water at a point: one of `WATER_KINDS` (`river`, `canal`, `pond`, ...) inside loaded tiles,
   * `'water'` from the shore field elsewhere, null on land.
   * @param {number} x @param {number} z
   * @returns {string|null}
   */
  kindAt(x, z) {
    const g = this.ctx.world.ground;
    if (g && typeof g.hasGround === 'function' && g.hasGround(x, z)) {
      const s = g.surfaceAt(x, z, this.level - 0.5, this._surf);
      if (s.loaded) return s.water ? (s.type === 'water' && s.surface) || WATER_KINDS[0] : null;
    }
    return this.field && fieldShoreDistance(this.field, x, z) > 0 ? WATER_KINDS[0] : null;
  }

  /**
   * Distance to the nearest bank in metres, positive on the water and negative on land, from the shore field:
   * accurate to about 3 m, clamped to -22 .. 118. 0 until the field is loaded.
   */
  shoreDistanceAt(x, z) {
    return this.field ? fieldShoreDistance(this.field, x, z) : 0;
  }

  /** 0 on a narrow canal .. 1 on the open river: the share of the wind sea the shader draws there. */
  opennessAt(x, z) {
    if (!this.field) return 0.6;
    const o = Math.min(1, Math.max(0, (fieldFetch(this.field, x, z) - 17) / 45));
    return o * o * (3 - 2 * o);
  }

  /** Height of the surface with waves at a point, world y (still level on ice). */
  heightAt(x, z) {
    if (this.frozenAt(x, z)) return this.level;
    const env = this.ctx.env;
    return this.level + waveHeight(x, z, env.uniforms.uTime.value, this.opennessAt(x, z), env.wind.x, env.wind.z);
  }

  /** True when the water at a point is under ice that carries: canals freeze before the open river. */
  frozenAt(x, z) {
    if (this.ice <= 0) return false;
    return this.ice > 0.85 - 0.35 * (1 - this.opennessAt(x, z));
  }

  /**
   * Leave a wake puff behind a boat: call it every 2 to 4 metres of the way, at the stern.
   * @param {number} x @param {number} z
   * @param {{width?: number, speed?: number, strength?: number}} [opts] hull width m (3), speed m/s (3),
   *   strength 0..1 (1)
   */
  addWake(x, z, opts) {
    this.wakes.add(x, z, opts);
  }

  /**
   * Where the bow of a boat near the player is: it raises real waves there (water/kelvin.js). Call it every frame for the
   * boats within `wakeReach` of the camera, besides `addWake`, which draws the trail seen from afar.
   * @param {number|string} id of the boat @param {number} x @param {number} z @param {number} dx @param {number} dz its way
   * @param {{length: number, beam: number, speed: number, strength: number, behind?: Function}} b see `Kelvin.trail`
   */
  wakeTrail(id, x, z, dx, dz, b) {
    if (this._wakeWaves && this.ice < 0.5) this.kelvin.trail(id, x, z, dx, dz, b);
  }

  /** Metres around the camera within which `wakeTrail` is wanted now, 0 when it draws nothing. */
  get wakeReach() {
    return this._wakeWaves && this.ice < 0.5 ? kelvinReach(this.ctx.camera.position.y - this.level) : 0;
  }

  /* ---------------------------------------------------------------------------------------- per frame */

  /** True when there is water within `r` metres of a point (coarse: nine probes of the shore field). */
  _waterNear(x, z, r) {
    const f = this.field;
    if (!f) return false;
    if (fieldShoreDistance(f, x, z) > -20) return true;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (let q = 1; q <= 4; q++) {
        if (fieldShoreDistance(f, x + c * r * q * 0.25, z + s * r * q * 0.25) > -20) return true;
      }
    }
    return false;
  }

  update(dt) {
    const ctx = this.ctx;
    const env = ctx.env;
    const u = this.material.uniforms;

    // wind
    const ws = Math.hypot(env.wind.x, env.wind.z);
    if (ws > 0.05) {
      const dx = env.wind.x / ws;
      const dz = env.wind.z / ws;
      u.uWindDir.value.set(dx, dz);
      // the second sea layer runs 27 degrees off the first
      u.uWindDir2.value.set(dx * 0.891 - dz * 0.454, dx * 0.454 + dz * 0.891);
    }
    u.uWindAmp.value = Math.min(1.6, 0.25 + ws / 5);
    u.uFlow.value.set(this.flow.x, this.flow.z);
    if (this._ownLamps) u.uLampsOn.value = env.night;
    u.uLampColsOn.value = (Number.isFinite(env.lampAdapt) ? env.lampAdapt : 1) * this.columns.update(ctx.camera.position, u.uLampsOn.value, ctx.world.lamps, this.field ? this._shoreAt : null);

    // ice
    const mode = this._iceMode;
    const ice = mode === 'on' ? 1 : mode === 'off' ? 0 : iceForDay(env.dayOfYear);
    if (ice !== this.ice) {
      const had = this.ice > 0.001;
      this.ice = ice;
      if (had !== ice > 0.001) this._features();
    }
    u.uIce.value = ice;
    // fallen leaves on the canals in the weeks they lie on the lawns (the calendar of the vegetation)
    u.uCanalLeaves.value = ice > 0.5 ? 0 : leafLitter(env.dayOfYear);
    // plates drift while the ice forms and breaks up, and stand still in midwinter
    u.uIceDrift.value = ice > 0 && ice < 0.9 ? 0.8 : 0;

    // wakes
    const wakeOn = this.wakes.update(ctx.renderer, ctx.camera.position);
    u.uWakeOn.value = wakeOn ? 1 : 0;
    if (wakeOn) {
      u.uWake.value = this.wakes.texture;
      u.uWakeRect.value.copy(this.wakes.rect);
    }
    const waves = this._wakeWaves && this.kelvin.update(ctx.renderer, ctx.camera, this.level);
    u.uKelvinOn.value = waves ? 1 : 0;
    if (waves) {
      u.uKelvin.value = this.kelvin.texture;
      u.uKelvinRect.value.copy(this.kelvin.rect);
    }

    // planar reflection: only near water, not from high up, and only while some water shows on the screen
    // (the frame water comes into view it has the modelled sky; the mirror follows from the next one)
    this.seen.update(dt);
    // Only water within the reflection distance counts as seen (farther off the mirror holds no houses, only
    // the sky and the tallest landmarks, and the shader's own sky stands in); in flight the reach grows.
    const camH = ctx.camera.position.y - this.level;
    this.probe.material.uniforms.uProbeReach.value = Math.max(300, this.reflection.distance) + 3 * Math.max(0, camH - 5);
    ctx.renderer.getDrawingBufferSize(_size);
    this.probe.material.uniforms.uProbeEvery.value = Math.max(1, _size.x * _size.y * MIRROR_SHARE);
    let refl = 0;
    if (this._reflections && this.seen.hiddenFor < REFLECTION_HOLD) {
      const cam = ctx.camera.position;
      const h = camH;
      if (h > 0.05 && h < REFLECTION_CEILING && this._waterNear(cam.x, cam.z, Math.min(600, 150 + h * 3))) {
        refl = 1 - Math.min(1, Math.max(0, (h - REFLECTION_CEILING * 0.7) / (REFLECTION_CEILING * 0.3)));
      }
    }
    this._reflWanted = refl > 0;
    u.uReflOn.value = refl;
    if (refl > 0) {
      u.uRefl.value = this.reflection.texture;
      u.uReflMatrix.value = this.reflection.matrix;
      const fovY = (ctx.camera.fov * Math.PI) / 180;
      u.uReflDistort.value.set(1 / (fovY * ctx.camera.aspect), 1 / fovY);
    }
  }

  dispose() {
    this._disposed = true;
    for (const off of this._off) off();
    this._off.length = 0;
    this.ctx.scene.remove(this.mesh);
    this.ctx.scene.remove(this.probe);
    this.probe.material.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this._waves.dispose();
    this._fieldTex.dispose();
    this.reflection.dispose();
    this.seen.dispose();
    this.wakes.dispose();
    this.kelvin.dispose();
    this.columns.dispose();
  }
}

/** @type {Water|null} */
let water = null;
let embankments = null;

export default {
  id: 'water',
  deps: ['tiles'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    defineSettings(ctx.settings);
    water = new Water(ctx);
    const tiles = ctx.world.tiles;
    // The placeholder water layer of the tile system gives way to the single plane.
    water._off.push(tiles.registerLayer({ id: 'water', lods: ['near', 'mid'], build: () => null }));
    for (const key of ['water.detail', 'water.reflections', 'water.reflectionScale', 'water.reflectionDistance', 'water.ice']) {
      water._off.push(ctx.settings.onChange(key, () => water && water._applySettings()));
    }
    ctx.world.water = water;

    // The stone frame of the water. A failure here must not take the water with it.
    try {
      const mod = await import('./embankments/index.js');
      embankments = await mod.initEmbankments(ctx);
    } catch (err) {
      embankments = null;
      console.error('[water] embankments are off:', err);
    }
  },

  update(dt, ctx) {
    if (water) water.update(dt);
    if (embankments && embankments.update) embankments.update(dt, ctx);
  },

  dispose() {
    if (embankments && embankments.dispose) embankments.dispose();
    embankments = null;
    if (!water) return;
    const ctx = water.ctx;
    water.dispose();
    if (ctx.world.water === water) ctx.world.water = null;
    water = null;
  },
};
