/**
 * Engine: renderer, scene, camera, main loop, system lifecycle and the shared context `ctx`.
 *
 * ```js
 * const engine = new Engine({ canvas, city, events, settings, params, uiRoot });
 * const ctx = engine.ctx;
 * engine.systems.add({ id, system });   // see src/systems.js
 * await engine.initSystems();
 * engine.start();
 * await engine.ready;                   // systems initialised and first frame rendered
 * ```
 *
 * One frame: resize check -> `env.advance(dt)` -> relief under the camera -> `update(dt, ctx)` of every ready system in the order of
 * `src/systems.js` -> `scheduler.tick()` -> render (plain, or the render override) -> `input.endFrame()`.
 * `dt` is clamped to `engine.maxDt` (0.1 s); in screenshot mode it is fixed at 1/60 s.
 */
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Color,
  SRGBColorSpace,
  NoToneMapping,
  ACESFilmicToneMapping,
  AgXToneMapping,
  NeutralToneMapping,
  HemisphereLight,
  DirectionalLight,
} from 'three';
import { SystemManager } from './systemManager.js';
import { Scheduler } from './scheduler.js';
import { Input } from './input.js';
import { Env } from './env.js';
import { WorkerPool } from './workers.js';
import { Player } from './player.js';
import { Relief, loadRelief, setCurrentRelief } from '../world/relief.js';

/**
 * @typedef {Object} Ctx
 * @property {Engine} engine
 * @property {WebGLRenderer} renderer
 * @property {Scene} scene
 * @property {PerspectiveCamera} camera
 * @property {import('./city.js').City} city
 * @property {import('./settings.js').Settings} settings
 * @property {import('./events.js').Events} events
 * @property {Input} input
 * @property {Env} env
 * @property {WorkerPool} workers
 * @property {Scheduler} scheduler
 * @property {World} world
 * @property {Player} player
 * @property {Ui} ui
 * @property {import('./params.js').Params} params URL parameters
 */

/**
 * `ctx.world`: filled by the world systems; every field is null until its system is ready, so always check.
 * @typedef {Object} World
 * @property {Object|null} tiles tile streaming (set by the `tiles` system)
 * @property {Ground|null} ground heights of the walkable surface
 * @property {Collision|null} collision obstacles for the player and for agents
 * @property {Object|null} nav navigation graph (set by the `nav` system)
 * @property {import('../world/relief.js').Relief} relief the hills; always there, flat in a flat city
 */

/**
 * `ctx.world.ground`: what the player controller (and everything else that stands on the ground) expects.
 * @typedef {Object} Ground
 * @property {(x: number, z: number, y?: number) => number} heightAt World y of the walkable surface at a
 *   world point. When `y` is given, return the highest surface at or below `y` (so that a caller on a bridge
 *   gets the deck and a caller under it gets the road); without it the topmost surface. Must return a finite
 *   number everywhere, also where no tile is loaded (0 there). The walker climbs ledges up to 0.55 m; a
 *   surface between 0.55 m and the body height (1.8 m) above the feet is a wall for it (it slides along);
 *   anything higher counts as overhead (a deck to walk under), so a taller solid needs a collision shape.
 * @property {(x: number, z: number) => boolean} [isLoaded] Optional. False while the ground data at a point
 *   is still loading; after a teleport the controller keeps the player on the topmost surface until it
 *   turns true.
 */

/**
 * `ctx.world.collision`: what the player controller calls in walk mode.
 * @typedef {Object} Collision
 * @property {(from: import('three').Vector3, to: import('three').Vector3, radius: number, height: number, out: import('three').Vector3) => import('three').Vector3} resolve
 *   A vertical cylinder (feet at `.y`, given radius and height) wants to move from `from` to `to`. Write the
 *   position it may end at into `out` (push it out of walls, slide along them; only x and z need to change)
 *   and return `out`. `from` and `to` must not be modified.
 */

/**
 * `ctx.ui`: DOM hooks of the core. The `ui` system adds its own API to this object.
 * @typedef {Object} Ui
 * @property {HTMLElement} root container above the canvas for HUD and menus (pointer-events: none; enable
 *   them on your own elements)
 * @property {import('./overlay.js').StartOverlay|null} overlay the built-in start overlay
 */

/** Token-based "something is still loading" counter (`ctx.engine.busy`). */
export class Busy {
  constructor() {
    this._tokens = new Map();
    this._next = 1;
  }

  /** Number of open tokens. */
  get count() {
    return this._tokens.size;
  }

  /**
   * Mark the start of a load. Always pair with `end` (use try/finally, or `track`).
   * @param {string} [label] shown in the debug overlay and in screenshot timeouts
   * @returns {number} token
   */
  begin(label = '') {
    const token = this._next++;
    this._tokens.set(token, label);
    return token;
  }

  /** @param {number} token the value `begin` returned; ending twice is harmless */
  end(token) {
    this._tokens.delete(token);
  }

  /**
   * Keep the engine busy until a promise settles.
   * @template T @param {Promise<T>} promise @param {string} [label] @returns {Promise<T>}
   */
  track(promise, label = '') {
    const token = this.begin(label);
    const done = () => this.end(token);
    promise.then(done, done);
    return promise;
  }

  /** Labels of the open tokens. @returns {string[]} */
  labels() {
    return [...this._tokens.values()].filter(Boolean);
  }
}

/**
 * Screenshot mode while the world is loading (not idle): nobody looks at these frames, and with the software renderer
 * (SwiftShader runs in the GPU process, at a higher priority than the page) every frame drawn takes the cores from
 * the workers that build the tiles: a city pose took 10-15 minutes, mostly spent drawing pictures of half a city.
 * So the frame loop then steps at most every SHOT_BUSY_STEP_MS (systems, streaming and the upload scheduler go on)
 * and draws one frame every SHOT_BUSY_RENDER_MS (programs compile and buffers upload along the way, not all at the end).
 * Once idle it runs and draws every frame again, so the picture is taken from frames drawn as usual.
 */
const SHOT_BUSY_STEP_MS = 50;
const SHOT_BUSY_RENDER_MS = 4000;

const TONE_MAPPINGS = {
  none: NoToneMapping,
  aces: ACESFilmicToneMapping,
  agx: AgXToneMapping,
  neutral: NeutralToneMapping,
};

export class Engine {
  /**
   * @param {Object} opts
   * @param {HTMLCanvasElement} opts.canvas
   * @param {import('./city.js').City} opts.city
   * @param {import('./events.js').Events} opts.events
   * @param {import('./settings.js').Settings} opts.settings
   * @param {import('./params.js').Params} opts.params
   * @param {HTMLElement} opts.uiRoot
   * @param {number} [opts.initTimeout] milliseconds the `init` of one system may hold up the others
   *   (default 15000, see systemManager.js)
   */
  constructor(opts) {
    const { canvas, city, events, settings, params } = opts;
    this.canvas = canvas;
    this.params = params;
    /** True in screenshot mode (`?shot=1`). */
    this.shot = !!params.shot;
    /** Largest dt handed to systems, seconds. */
    this.maxDt = 0.1;
    /** Seconds since start (sum of dt). */
    this.time = 0;
    /** Last frame's dt, seconds. */
    this.dt = 0;
    /** Frames rendered. */
    this.frame = 0;
    this.running = false;
    this.isReady = false;
    /** Resolves when the systems are initialised and the first frame is on screen. @type {Promise<void>} */
    this.ready = new Promise((resolve) => {
      this._resolveReady = resolve;
    });
    this.busy = new Busy();

    this._defineSettings(settings);

    this.renderer = new WebGLRenderer({
      canvas,
      antialias: !!settings.get('render.antialias'),
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    // Several render calls per frame (shadows, post-processing passes) must add up in the statistics.
    this.renderer.info.autoReset = false;
    this.renderer.setClearColor(new Color(0x9fb4c8), 1);

    this.scene = new Scene();
    this.scene.name = 'world';
    this.camera = new PerspectiveCamera(settings.get('render.fov'), 1, 0.2, 25000);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera); // so that objects parented to the camera are rendered

    this.scheduler = new Scheduler({ budgetMs: this.shot ? 40 : settings.get('perf.uploadBudget') });
    const input = new Input({ element: canvas, events, allowLock: !this.shot });
    const env = new Env({ lat: city.origin.lat, lon: city.origin.lon, timezoneOffsetHours: city.timezoneOffsetHours });
    if (params.day !== undefined) env.dayOfYear = params.day;
    if (params.time !== undefined) env.setTime(params.time);
    env.clockLocked = this.shot;
    /** @type {World} */
    const world = { tiles: null, ground: null, collision: null, nav: null, relief: setCurrentRelief(new Relief(city)) };
    const player = new Player({ camera: this.camera, events, city, world });

    /** @type {Ctx} */
    this.ctx = {
      engine: this,
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      city,
      settings,
      events,
      input,
      env,
      workers: new WorkerPool(),
      scheduler: this.scheduler,
      world,
      player,
      ui: { root: opts.uiRoot, overlay: null },
      params,
    };

    // The hills must be there before the first material is compiled and the first chunk is cut into tiles.
    /** @type {Promise<Relief>} settles in one microtask in a flat city */
    this._relief = loadRelief({ relief: world.relief, city, params, workers: this.ctx.workers, renderer: this.renderer, scene: this.scene });

    this.systems = new SystemManager({
      initTimeout: opts.initTimeout,
      onError: (rec, phase, error, disabled) => {
        events.emit('system:error', { id: rec.id, phase, error, disabled });
      },
      // An init that ran out of time no longer holds the start up, but the engine is not idle until it is
      // done: a screenshot waits for it (and names it when it gives up).
      onLate: (rec, done) => {
        this.busy.track(done, `init ${rec.id}`);
        events.emit('system:late', { id: rec.id });
      },
      onReady: (rec, late) => {
        if (late && (rec.id === 'sky' || rec.id === 'lighting')) this._removeFallbackLights();
        events.emit('system:ready', { id: rec.id, late });
      },
    });

    this._renderOverride = null;
    this._overrideOwnsToneMapping = false;
    this._overrideStreak = 0;
    this._size = { w: 0, h: 0, pr: 0 };
    this._last = 0;
    this._lastRender = 0;
    /** Frames drawn and frames stepped without drawing (screenshot mode while loading). */
    this.renders = 0;
    this.skippedRenders = 0;
    this._raf = 0;
    this._onFrame = (now) => this._loop(now);
    this._fallbackLights = null;
    this._initDone = false;
    this._loopErrors = null;

    /** Frame statistics, refreshed every frame. Use `getStats()` for a JSON snapshot. */
    this.stats = {
      fps: 0,
      frameMs: 0, // smoothed time between frames
      cpuMs: 0, // smoothed time spent inside the frame callback (systems + render submission)
      drawCalls: 0,
      triangles: 0,
      lines: 0,
      points: 0,
      geometries: 0,
      textures: 0,
      programs: 0,
    };

    settings.onChange('render.fov', (v) => {
      this.camera.fov = v;
      this.camera.updateProjectionMatrix();
    });
    settings.onChange('render.pixelRatio', () => this.resize());
    settings.onChange('render.exposure', () => this._applyToneMapping());
    settings.onChange('render.toneMapping', () => this._applyToneMapping());
    settings.onChange('perf.uploadBudget', (v) => {
      if (!this.shot) this.scheduler.budgetMs = v;
    });
    this._applyToneMapping();
    this.resize();
    player.syncCamera();
  }

  /** True when nothing is loading: no busy tokens, no scheduled uploads, no worker tasks. */
  get idle() {
    return this.busy.count === 0 && this.scheduler.pending === 0 && this.ctx.workers.pending === 0;
  }

  /**
   * Initialise the registered systems in dependency order. Never throws; see `engine.systems.summary()`.
   * A system whose `init` does not settle within the timeout is left behind (`pending`, `late`) and joins in
   * when it is done; until then the engine is busy with the token `init <id>`.
   * @returns {Promise<void>}
   */
  async initSystems() {
    const token = this.busy.begin('systems');
    try {
      const relief = await this._relief;
      if (relief && (relief.problem || relief.wantsTest)) this._reportRelief(relief);
      await this.systems.initAll(this.ctx);
    } finally {
      this.busy.end(token);
    }
    if (!this.systems.isReady('sky') && !this.systems.isReady('lighting')) this._addFallbackLights();
    this._initDone = true; // the next rendered frame resolves `ready`
  }

  /** Start the main loop. */
  start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    this._raf = requestAnimationFrame(this._onFrame);
  }

  /** Stop the main loop (systems stay initialised). */
  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
  }

  /**
   * Replace the plain `renderer.render(scene, camera)` call, for post-processing.
   * The function is called once per frame after all systems were updated. If it throws three frames in a
   * row it is removed and the plain render comes back.
   * @param {((dt: number, ctx: Ctx) => void)|null} fn `null` restores the plain render
   * @param {{ownsToneMapping?: boolean}} [opts] `ownsToneMapping: true` when the override applies tone mapping
   *   and exposure itself (read `render.toneMapping` / `render.exposure` from settings): the engine then
   *   keeps `renderer.toneMapping` at `NoToneMapping`
   */
  setRenderOverride(fn, opts) {
    this._renderOverride = typeof fn === 'function' ? fn : null;
    this._overrideOwnsToneMapping = !!(this._renderOverride && opts && opts.ownsToneMapping);
    this._overrideStreak = 0;
    this._applyToneMapping();
  }

  /** The active render override, or null. */
  get renderOverride() {
    return this._renderOverride;
  }

  /**
   * Run one frame by hand (the loop calls this). Useful in tests and in `--eval` scripts:
   * `vw.engine.stop(); for (let i = 0; i < 120; i++) vw.engine.step(1 / 60, false); vw.engine.start();`
   * advances the simulation by exactly two seconds.
   * @param {number} dt seconds
   * @param {boolean} [render] false skips drawing (simulation only), default true
   */
  step(dt, render = true) {
    const t0 = performance.now();
    const ctx = this.ctx;
    this._checkSize();
    // a step without drawing keeps the counters of the last frame drawn
    if (render) this.renderer.info.reset();
    this.dt = dt;
    this.time += dt;
    ctx.env.advance(dt);
    const relief = ctx.world.relief;
    relief.frame(this.camera.position.x, this.camera.position.z);
    this.systems.update(dt, ctx);
    this.scheduler.tick();
    if (render) {
      relief.frame(this.camera.position.x, this.camera.position.z);
      this._render(dt);
      this.renders++;
    }
    ctx.input.endFrame();
    this.frame++;

    const info = this.renderer.info;
    const s = this.stats;
    s.drawCalls = info.render.calls;
    s.triangles = info.render.triangles;
    s.lines = info.render.lines;
    s.points = info.render.points;
    s.geometries = info.memory.geometries;
    s.textures = info.memory.textures;
    s.programs = info.programs ? info.programs.length : 0;
    s.cpuMs += (performance.now() - t0 - s.cpuMs) * 0.1;

    if (!this.isReady && this._initDone && render) {
      this.isReady = true;
      ctx.events.emit('engine:ready', {});
      this._resolveReady();
    }
  }

  /**
   * Apply the canvas size and the pixel-ratio cap to the renderer and the camera. Emits `engine:resize` when
   * something changed. A canvas without a layout size (hidden with `display: none`, or not in the document)
   * keeps the size it had: nothing is resized and nothing is emitted until it is laid out again.
   */
  resize() {
    const canvas = this.canvas;
    let w = canvas.clientWidth;
    let h = canvas.clientHeight;
    if (!(w > 0 && h > 0)) {
      if (this._size.w > 0) return;
      // Never laid out yet: start from the window. The drawing buffer size (`canvas.width`) is no substitute,
      // it already contains the pixel ratio and would grow by it on every call.
      w = (typeof window !== 'undefined' && window.innerWidth) || 1;
      h = (typeof window !== 'undefined' && window.innerHeight) || 1;
    }
    const cap = this.ctx ? this.ctx.settings.get('render.pixelRatio') : 1;
    const pr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, cap || 1);
    const size = this._size;
    if (w === size.w && h === size.h && pr === size.pr) return;
    size.w = w;
    size.h = h;
    size.pr = pr;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.ctx) {
      this.ctx.events.emit('engine:resize', {
        width: Math.floor(w * pr),
        height: Math.floor(h * pr),
        cssWidth: w,
        cssHeight: h,
        pixelRatio: pr,
      });
    }
  }

  /**
   * JSON-safe snapshot of the engine state: frame statistics, loading state, systems, player.
   * This is what `window.__vw.stats()` returns and what `npm run shot -- --stats` prints.
   */
  getStats() {
    const ctx = this.ctx;
    const p = ctx.player;
    const geo = ctx.city.fromWorld(p.position.x, p.position.z);
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      ready: this.isReady,
      idle: this.idle,
      frame: this.frame,
      renders: this.renders,
      time: r2(this.time),
      fps: r2(this.stats.fps),
      frameMs: r2(this.stats.frameMs),
      cpuMs: r2(this.stats.cpuMs),
      drawCalls: this.stats.drawCalls,
      triangles: this.stats.triangles,
      lines: this.stats.lines,
      points: this.stats.points,
      geometries: this.stats.geometries,
      textures: this.stats.textures,
      programs: this.stats.programs,
      busy: this.busy.count,
      busyLabels: this.busy.labels(),
      scheduler: this.scheduler.pending,
      workers: ctx.workers.stats(),
      size: { width: this._size.w, height: this._size.h, pixelRatio: this._size.pr },
      city: { id: ctx.city.id, error: ctx.city.error ? ctx.city.error.message : null },
      preset: ctx.settings.preset,
      env: { time: r2(ctx.env.time), night: r2(ctx.env.night), sunAltitudeDeg: r2((ctx.env.sunAltitude * 180) / Math.PI) },
      player: {
        x: r2(p.position.x),
        y: r2(p.position.y),
        z: r2(p.position.z),
        lat: Math.round(geo.lat * 1e6) / 1e6,
        lon: Math.round(geo.lon * 1e6) / 1e6,
        yaw: r2(p.yawDeg),
        pitch: r2(p.pitchDeg),
        mode: p.mode,
        tile: ctx.city.tileKeyAt(p.position.x, p.position.z),
      },
      systems: this.systems.summary(),
    };
  }

  /** Stop the loop, dispose the systems, the workers and the renderer. */
  dispose() {
    this.stop();
    this.systems.dispose();
    this.ctx.workers.dispose();
    this.ctx.input.dispose();
    this.renderer.dispose();
  }

  /* ------------------------------------------------------------------------------------------ private */

  _defineSettings(settings) {
    settings.define({
      key: 'render.pixelRatio',
      label: 'Плотность пикселей (предел)',
      description: 'Ограничивает разрешение рендера на экранах с высокой плотностью пикселей',
      category: 'Графика',
      type: 'range',
      min: 0.5,
      max: 2,
      step: 0.05,
      default: 1.5,
      presets: { low: 0.75, medium: 1, high: 1.5, ultra: 2 },
    });
    settings.define({
      key: 'render.antialias',
      label: 'Сглаживание (MSAA)',
      description: 'Вступает в силу после перезагрузки страницы',
      category: 'Графика',
      type: 'bool',
      default: true,
      presets: { low: false, medium: true, high: true, ultra: true },
      restart: true,
    });
    settings.define({
      key: 'render.fov',
      label: 'Угол обзора',
      category: 'Графика',
      type: 'range',
      min: 50,
      max: 100,
      step: 1,
      unit: '°',
      default: 70,
    });
    settings.define({
      key: 'render.exposure',
      label: 'Экспозиция',
      category: 'Графика',
      type: 'range',
      min: 0.4,
      max: 2,
      step: 0.05,
      default: 1,
    });
    settings.define({
      key: 'render.toneMapping',
      label: 'Тональная компрессия',
      category: 'Графика',
      type: 'select',
      options: [
        { value: 'neutral', label: 'Нейтральная' },
        { value: 'aces', label: 'ACES' },
        { value: 'agx', label: 'AgX' },
        { value: 'none', label: 'Выключена' },
      ],
      // Neutral keeps facade colours true to the palette; the filmic curves shift and desaturate pastels.
      default: 'neutral',
    });
    settings.define({
      key: 'perf.uploadBudget',
      label: 'Бюджет подгрузки на кадр',
      description: 'Сколько миллисекунд кадра можно тратить на подгрузку города',
      category: 'Графика',
      type: 'range',
      min: 1,
      max: 16,
      step: 1,
      unit: 'мс',
      default: 4,
      presets: { low: 2, medium: 3, high: 4, ultra: 6 },
    });
  }

  _applyToneMapping() {
    const settings = this.ctx ? this.ctx.settings : null;
    if (!settings) return;
    if (this._overrideOwnsToneMapping) {
      this.renderer.toneMapping = NoToneMapping;
      this.renderer.toneMappingExposure = 1;
      return;
    }
    const tm = TONE_MAPPINGS[settings.get('render.toneMapping')];
    this.renderer.toneMapping = tm !== undefined ? tm : NeutralToneMapping;
    this.renderer.toneMappingExposure = settings.get('render.exposure');
  }

  /** The hills were asked for and are off, or the self-test was asked for: say so once the city is on the screen. */
  _reportRelief(relief) {
    this.ready.then(async () => {
      const { showProblem, showSelfTest } = await import('../world/relief/selftest.js');
      if (relief.problem) showProblem(this.ctx, relief.problem);
      else showSelfTest(this.ctx);
    }).catch((err) => console.warn('[relief] self-test:', err && err.message));
  }

  _checkSize() {
    const c = this.canvas;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (!(w > 0 && h > 0)) return; // hidden: keep the last size
    if (w !== this._size.w || h !== this._size.h) this.resize();
    else if (this.frame % 30 === 0) this.resize(); // catches devicePixelRatio changes (zoom, other monitor)
  }

  _render(dt) {
    const override = this._renderOverride;
    if (override) {
      try {
        override(dt, this.ctx);
        this._overrideStreak = 0;
        return;
      } catch (err) {
        this._overrideStreak++;
        if (this._overrideStreak >= 3) {
          console.error('[engine] render override keeps failing and was removed:', err);
          this.setRenderOverride(null);
          this.ctx.events.emit('system:error', { id: 'render-override', phase: 'update', error: err, disabled: true });
        } else {
          console.warn('[engine] render override threw:', err && err.message);
        }
        this.renderer.setRenderTarget(null);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  _loop(now) {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._onFrame);
    let render = true;
    if (this.shot && this.isReady && !this.idle) {
      if (now - this._last < SHOT_BUSY_STEP_MS) return;
      render = now - this._lastRender >= SHOT_BUSY_RENDER_MS;
    }
    if (render) this._lastRender = now;
    else this.skippedRenders++;
    const elapsed = now - this._last;
    this._last = now;
    const s = this.stats;
    if (elapsed > 0) {
      s.frameMs += (elapsed - s.frameMs) * (s.frameMs === 0 ? 1 : 0.1);
      s.fps = 1000 / s.frameMs;
    }
    const dt = this.shot ? 1 / 60 : Math.min(this.maxDt, Math.max(0, elapsed / 1000));
    try {
      this.step(dt, render);
    } catch (err) {
      // Nothing in step() should throw (systems and overrides are guarded); if the renderer itself does,
      // keep the loop alive and report once per distinct message.
      if (!this._loopErrors) this._loopErrors = new Set();
      const msg = String(err && err.message);
      if (!this._loopErrors.has(msg)) {
        this._loopErrors.add(msg);
        console.error('[engine] frame failed:', err);
      }
    }
  }

  /** Lights for sessions without a sky or lighting system (`?systems=tiles`), so lit materials are visible. */
  _addFallbackLights() {
    if (this._fallbackLights) return;
    const env = this.ctx.env;
    const hemi = new HemisphereLight(env.ambientSky, env.ambientGround, env.ambientIntensity);
    hemi.name = 'fallback-hemisphere';
    const sun = new DirectionalLight(env.sunColor, env.sunIntensity);
    sun.name = 'fallback-sun';
    sun.position.copy(env.lightDir).multiplyScalar(1000);
    this.scene.add(hemi, sun);
    this.scene.background = env.skyHorizon;
    this._fallbackLights = { hemi, sun };
  }

  /** The sky or the lighting system arrived after all (a late init): its lights replace the stand-ins. */
  _removeFallbackLights() {
    const f = this._fallbackLights;
    if (!f) return;
    this.scene.remove(f.hemi, f.sun);
    if (this.scene.background === this.ctx.env.skyHorizon) this.scene.background = null;
    this._fallbackLights = null;
  }
}
