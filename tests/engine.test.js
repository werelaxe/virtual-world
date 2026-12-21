import { describe, it, expect, afterEach } from 'vitest';
import { Engine, Busy } from '../src/core/engine.js';
import { SystemManager } from '../src/core/systemManager.js';

/**
 * The engine needs WebGL, so these tests run its methods on a stand-in object: a canvas with a layout size,
 * a renderer that sizes the drawing buffer the way three.js does, and the few fields the methods read.
 */
function standIn({ cssWidth, cssHeight, cap = 2 }) {
  const events = [];
  const sizes = [];
  const self = {
    canvas: { clientWidth: cssWidth, clientHeight: cssHeight, width: 300, height: 150 },
    _size: { w: 0, h: 0, pr: 0 },
    frame: 1,
    camera: { aspect: 0, updates: 0, updateProjectionMatrix() { this.updates++; } },
    ctx: {
      settings: { get: (key) => (key === 'render.pixelRatio' ? cap : undefined) },
      events: { emit: (type, payload) => events.push([type, payload]) },
    },
    events,
    sizes,
  };
  self.renderer = {
    pr: 1,
    setPixelRatio(pr) {
      this.pr = pr;
    },
    setSize(w, h) {
      // WebGLRenderer.setSize: the drawing buffer is the CSS size times the pixel ratio
      self.canvas.width = Math.floor(w * this.pr);
      self.canvas.height = Math.floor(h * this.pr);
      sizes.push([self.canvas.width, self.canvas.height]);
    },
  };
  self.resize = Engine.prototype.resize;
  self._checkSize = Engine.prototype._checkSize;
  return self;
}

describe('Engine.resize', () => {
  const realWindow = globalThis.window;
  afterEach(() => {
    if (realWindow === undefined) delete globalThis.window;
    else globalThis.window = realWindow;
  });

  it('sizes the drawing buffer from the layout size and the capped pixel ratio', () => {
    globalThis.window = { devicePixelRatio: 1.5, innerWidth: 1920, innerHeight: 1080 };
    const e = standIn({ cssWidth: 960, cssHeight: 540 });
    e.resize();
    expect(e.sizes).toEqual([[1440, 810]]);
    expect(e.camera.aspect).toBeCloseTo(16 / 9, 9);
    expect(e.events).toEqual([['engine:resize', { width: 1440, height: 810, cssWidth: 960, cssHeight: 540, pixelRatio: 1.5 }]]);
    // nothing changed: nothing happens
    e.resize();
    e._checkSize();
    expect(e.sizes.length).toBe(1);
    expect(e.events.length).toBe(1);
    // the window was resized
    e.canvas.clientWidth = 700;
    e.canvas.clientHeight = 900;
    e._checkSize();
    expect(e.sizes[1]).toEqual([1050, 1350]);
    expect(e.camera.aspect).toBeCloseTo(700 / 900, 9);
    // the setting caps the pixel ratio
    const capped = standIn({ cssWidth: 800, cssHeight: 600, cap: 1 });
    capped.resize();
    expect(capped.sizes).toEqual([[800, 600]]);
  });

  it('keeps its size while the canvas is hidden, at any pixel ratio', () => {
    // display: none gives a layout size of 0 x 0. The drawing buffer used to be taken as the CSS size then
    // and grew by the pixel ratio every frame: 1440, 2160, 3240, ... 24603 pixels wide after 8 frames.
    globalThis.window = { devicePixelRatio: 1.5, innerWidth: 1920, innerHeight: 1080 };
    const e = standIn({ cssWidth: 960, cssHeight: 540 });
    e.resize();
    e.canvas.clientWidth = 0;
    e.canvas.clientHeight = 0;
    for (let frame = 0; frame < 60; frame++) {
      e.frame = frame;
      e._checkSize();
      e.resize();
    }
    expect(e.sizes).toEqual([[1440, 810]]);
    expect(e.events.length).toBe(1);
    expect(e.camera.aspect).toBeCloseTo(16 / 9, 9);
    // shown again at another size
    e.canvas.clientWidth = 640;
    e.canvas.clientHeight = 480;
    e._checkSize();
    expect(e.sizes).toEqual([[1440, 810], [960, 720]]);
    expect(e.events.length).toBe(2);
  });

  it('starts from the window when the canvas was never laid out', () => {
    globalThis.window = { devicePixelRatio: 2, innerWidth: 800, innerHeight: 600 };
    const e = standIn({ cssWidth: 0, cssHeight: 0, cap: 2 });
    e.resize();
    e.resize();
    e.resize();
    expect(e.sizes).toEqual([[1600, 1200]]);
  });
});

describe('Busy and Engine.idle', () => {
  it('counts tokens; ending twice is harmless; track ends when the promise settles either way', async () => {
    const busy = new Busy();
    expect(busy.count).toBe(0);
    const a = busy.begin('tiles');
    const b = busy.begin();
    expect(busy.count).toBe(2);
    expect(busy.labels()).toEqual(['tiles']);
    busy.end(a);
    busy.end(a);
    expect(busy.count).toBe(1);
    busy.end(b);
    let release;
    const p = busy.track(new Promise((_, reject) => (release = reject)), 'nav');
    expect(busy.labels()).toEqual(['nav']);
    release(new Error('no'));
    await p.catch(() => {});
    await Promise.resolve();
    expect(busy.count).toBe(0);
  });

  it('idle needs no token, no scheduled job and no worker task', () => {
    const idle = Object.getOwnPropertyDescriptor(Engine.prototype, 'idle').get;
    const e = { busy: new Busy(), scheduler: { pending: 0 }, ctx: { workers: { pending: 0 } } };
    expect(idle.call(e)).toBe(true);
    const t = e.busy.begin('x');
    expect(idle.call(e)).toBe(false);
    e.busy.end(t);
    e.scheduler.pending = 1;
    expect(idle.call(e)).toBe(false);
    e.scheduler.pending = 0;
    e.ctx.workers.pending = 2;
    expect(idle.call(e)).toBe(false);
  });

  it('a system whose init hangs does not stop the engine from starting, and keeps it busy by name', async () => {
    // initSystems as the engine runs it, with the hooks the engine installs
    const busy = new Busy();
    const emitted = [];
    const systems = new SystemManager({
      initTimeout: 20,
      log: { error() {}, warn() {} },
      onLate: (rec, done) => {
        busy.track(done, `init ${rec.id}`);
        emitted.push(['system:late', rec.id]);
      },
    });
    let finish;
    systems.add({ id: 'sky', system: { id: 'sky' } });
    systems.add({ id: 'traffic', system: { id: 'traffic', init: () => new Promise((resolve) => (finish = resolve)) } });
    systems.add({ id: 'ui', system: { id: 'ui' } });
    const e = { busy, systems, ctx: {}, _initDone: false, _addFallbackLights() {} };
    await Engine.prototype.initSystems.call(e);
    expect(e._initDone).toBe(true);
    expect(systems.isReady('ui')).toBe(true);
    expect(busy.labels()).toEqual(['init traffic']);
    expect(emitted).toEqual([['system:late', 'traffic']]);
    finish();
    await systems.whenSettled();
    await Promise.resolve();
    expect(systems.isReady('traffic')).toBe(true);
    expect(busy.count).toBe(0);
  });
});

describe('Engine frame loop in screenshot mode', () => {
  const realRaf = globalThis.requestAnimationFrame;
  afterEach(() => {
    if (realRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = realRaf;
  });

  function loopStandIn(shot) {
    globalThis.requestAnimationFrame = () => 1;
    const steps = [];
    const e = {
      running: true,
      shot,
      isReady: true,
      busyNow: true,
      get idle() {
        return !this.busyNow;
      },
      maxDt: 0.1,
      _last: 0,
      _lastRender: 0,
      _loopErrors: null,
      skippedRenders: 0,
      stats: { frameMs: 0, fps: 0 },
      step(dt, render) {
        steps.push(render);
      },
    };
    e._onFrame = (now) => Engine.prototype._loop.call(e, now);
    return { e, steps };
  }

  it('while the world loads it steps at most every 50 ms and draws one frame in 4 s; once idle, every frame', () => {
    const { e, steps } = loopStandIn(true);
    for (let t = 1000; t <= 9000; t += 1000 / 60) e._onFrame(t);
    // 8 s at 60 Hz: about 20 steps a second, 2 or 3 of them drawn
    expect(steps.length).toBeGreaterThan(130);
    expect(steps.length).toBeLessThan(170);
    expect(steps.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    expect(steps.filter(Boolean).length).toBeLessThanOrEqual(3);
    expect(e.skippedRenders).toBe(steps.filter((r) => !r).length);
    steps.length = 0;
    e.busyNow = false;
    for (let k = 0; k < 30; k++) e._onFrame(9100 + (k * 1000) / 60);
    expect(steps.length).toBe(30);
    expect(steps.every(Boolean)).toBe(true);
  });

  it('a page that is not in screenshot mode always steps and draws', () => {
    const { e, steps } = loopStandIn(false);
    for (let k = 0; k < 30; k++) e._onFrame(1000 + (k * 1000) / 60);
    expect(steps.length).toBe(30);
    expect(steps.every(Boolean)).toBe(true);
  });
});
