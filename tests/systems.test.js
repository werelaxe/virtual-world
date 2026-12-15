import { describe, it, expect, vi } from 'vitest';
import { SystemManager } from '../src/core/systemManager.js';
import { loadSystems, SYSTEMS } from '../src/systems.js';

const quiet = () => ({ error: vi.fn(), warn: vi.fn() });

/** A system that records what happens to it. */
function sys(id, log, extra = {}) {
  return {
    id,
    init() {
      log.push(`init:${id}`);
    },
    update() {
      log.push(`update:${id}`);
    },
    dispose() {
      log.push(`dispose:${id}`);
    },
    ...extra,
  };
}

describe('SystemManager: ordering', () => {
  it('initialises dependencies first, updates in registration order, disposes in reverse init order', async () => {
    const log = [];
    const m = new SystemManager({ log: quiet() });
    // registered (= update) order: birds, sky, tiles; birds needs tiles, tiles needs sky
    m.add({ id: 'birds', system: sys('birds', log, { deps: ['tiles'] }) });
    m.add({ id: 'sky', system: sys('sky', log) });
    m.add({ id: 'tiles', system: sys('tiles', log, { deps: ['sky'] }) });
    await m.initAll({});
    expect(log).toEqual(['init:sky', 'init:tiles', 'init:birds']);
    expect(m.initOrder).toEqual(['sky', 'tiles', 'birds']);
    log.length = 0;
    m.update(0.016, {});
    expect(log).toEqual(['update:birds', 'update:sky', 'update:tiles']);
    log.length = 0;
    m.dispose();
    expect(log).toEqual(['dispose:birds', 'dispose:tiles', 'dispose:sky']);
  });

  it('keeps registration order when there are no constraints', async () => {
    const log = [];
    const m = new SystemManager({ log: quiet() });
    for (const id of ['a', 'b', 'c', 'd']) m.add({ id, system: sys(id, log) });
    await m.initAll({});
    expect(log).toEqual(['init:a', 'init:b', 'init:c', 'init:d']);
  });

  it('"after" orders without requiring the other system', async () => {
    const log = [];
    const m = new SystemManager({ log: quiet() });
    m.add({ id: 'post', system: sys('post', log, { after: ['weather', 'ghost'] }) });
    m.add({ id: 'weather', system: sys('weather', log) });
    await m.initAll({});
    expect(log).toEqual(['init:weather', 'init:post']); // "ghost" is not registered: ignored
    expect(m.isReady('post')).toBe(true);
  });

  it('awaits asynchronous init before starting dependants and passes ctx', async () => {
    const log = [];
    const ctx = { tag: 'ctx' };
    const m = new SystemManager({ log: quiet() });
    m.add({
      id: 'slow',
      system: {
        id: 'slow',
        async init(c) {
          await new Promise((r) => setTimeout(r, 15));
          log.push(['slow done', c.tag]);
        },
      },
    });
    m.add({ id: 'fast', system: { id: 'fast', deps: ['slow'], init: () => log.push(['fast']) } });
    await m.initAll(ctx);
    expect(log).toEqual([['slow done', 'ctx'], ['fast']]);
  });

  it('rejects duplicate ids', () => {
    const m = new SystemManager({ log: quiet() });
    m.add({ id: 'a', system: { id: 'a' } });
    expect(() => m.add({ id: 'a', system: { id: 'a' } })).toThrow();
  });
});

describe('SystemManager: error isolation', () => {
  it('a system whose init throws fails alone; its dependants are blocked; the rest runs', async () => {
    const log = [];
    const errors = [];
    const out = quiet();
    const m = new SystemManager({ log: out, onError: (rec, phase, err, disabled) => errors.push([rec.id, phase, err.message, disabled]) });
    m.add({ id: 'sky', system: sys('sky', log) });
    m.add({
      id: 'tiles',
      system: sys('tiles', log, {
        init() {
          throw new Error('no data');
        },
      }),
    });
    m.add({ id: 'roads', system: sys('roads', log, { deps: ['tiles'] }) });
    m.add({ id: 'player', system: sys('player', log) });
    await expect(m.initAll({})).resolves.toBeUndefined();
    expect(m.get('sky').state).toBe('ready');
    expect(m.get('tiles').state).toBe('failed');
    expect(m.get('roads').state).toBe('blocked');
    expect(m.get('roads').error.message).toMatch(/dependency "tiles" is failed/);
    expect(m.get('player').state).toBe('ready');
    expect(errors).toEqual([
      ['tiles', 'init', 'no data', true],
      ['roads', 'init', 'dependency "tiles" is failed', true],
    ]);
    log.length = 0;
    m.update(0.016, {});
    expect(log).toEqual(['update:sky', 'update:player']);
    expect(out.error).toHaveBeenCalled();
  });

  it('a rejected async init is a failure too', async () => {
    const m = new SystemManager({ log: quiet() });
    m.add({ id: 'a', system: { id: 'a', init: () => Promise.reject(new Error('async boom')) } });
    m.add({ id: 'b', system: { id: 'b' } });
    await m.initAll({});
    expect(m.get('a').state).toBe('failed');
    expect(m.get('a').error.message).toBe('async boom');
    expect(m.isReady('b')).toBe(true);
  });

  it('missing modules are skipped silently; systems depending on them are blocked quietly', async () => {
    const out = quiet();
    const m = new SystemManager({ log: out });
    m.add({ id: 'tiles', missing: true });
    m.add({ id: 'far', system: { id: 'far', deps: ['tiles'] } });
    m.add({ id: 'sky', system: { id: 'sky' } });
    await m.initAll({});
    expect(m.get('tiles').state).toBe('missing');
    expect(m.get('far').state).toBe('blocked');
    expect(m.isReady('sky')).toBe(true);
    expect(out.error).not.toHaveBeenCalled(); // an absent module is normal while the project grows
    expect(out.warn).not.toHaveBeenCalled();
  });

  it('an import error (syntax error in the module) only disables that system', async () => {
    const m = new SystemManager({ log: quiet() });
    m.add({ id: 'broken', error: new SyntaxError('Unexpected token') });
    m.add({ id: 'nodefault', system: null });
    m.add({ id: 'ok', system: { id: 'ok' } });
    await m.initAll({});
    expect(m.get('broken').state).toBe('failed');
    expect(m.get('broken').errorPhase).toBe('import');
    expect(m.get('nodefault').state).toBe('failed');
    expect(m.isReady('ok')).toBe(true);
  });

  it('a system that keeps throwing in update is disabled after maxStreak; others never miss a frame', async () => {
    const out = quiet();
    const errors = [];
    const m = new SystemManager({ log: out, maxStreak: 3, onError: (rec, phase, err, disabled) => errors.push([rec.id, phase, disabled]) });
    let badCalls = 0;
    let goodCalls = 0;
    m.add({
      id: 'bad',
      system: {
        id: 'bad',
        update() {
          badCalls++;
          throw new Error('every frame');
        },
      },
    });
    m.add({ id: 'good', system: { id: 'good', update: () => goodCalls++ } });
    await m.initAll({});
    for (let i = 0; i < 10; i++) expect(() => m.update(0.016, {})).not.toThrow();
    expect(badCalls).toBe(3);
    expect(goodCalls).toBe(10);
    expect(m.get('bad').state).toBe('disabled');
    expect(m.get('bad').errorCount).toBe(3);
    expect(errors).toEqual([
      ['bad', 'update', false],
      ['bad', 'update', false],
      ['bad', 'update', true],
    ]);
    expect(out.error).toHaveBeenCalledTimes(2); // first failure in full, and the "disabled" report
    expect(out.warn).toHaveBeenCalledTimes(1); // the repeat in between is one short line
    const row = m.summary().find((s) => s.id === 'bad');
    expect(row).toMatchObject({ state: 'disabled', error: 'every frame', phase: 'update', errors: 3 });
  });

  it('an occasional failure does not disable: the streak resets on success', async () => {
    const m = new SystemManager({ log: quiet(), maxStreak: 3 });
    let n = 0;
    m.add({
      id: 'flaky',
      system: {
        id: 'flaky',
        update() {
          n++;
          if (n % 2 === 0) throw new Error('sometimes');
        },
      },
    });
    await m.initAll({});
    for (let i = 0; i < 20; i++) m.update(0.016, {});
    expect(n).toBe(20);
    expect(m.get('flaky').state).toBe('ready');
    expect(m.get('flaky').errorCount).toBe(10);
  });

  it('a dependency cycle fails the systems on the cycle, not the others', async () => {
    const m = new SystemManager({ log: quiet() });
    m.add({ id: 'a', system: { id: 'a', deps: ['b'] } });
    m.add({ id: 'b', system: { id: 'b', deps: ['a'] } });
    m.add({ id: 'c', system: { id: 'c' } });
    await m.initAll({});
    expect(m.get('a').state).toBe('failed');
    expect(m.get('b').state).toBe('failed');
    expect(m.get('a').error.message).toMatch(/cycle/);
    expect(m.isReady('c')).toBe(true);
  });

  it('a throwing dispose does not stop the others; a broken error hook is ignored', async () => {
    const log = [];
    const m = new SystemManager({
      log: quiet(),
      onError: () => {
        throw new Error('hook is broken');
      },
    });
    m.add({
      id: 'a',
      system: sys('a', log, {
        dispose() {
          throw new Error('dispose failed');
        },
      }),
    });
    m.add({ id: 'b', system: sys('b', log) });
    await m.initAll({});
    expect(() => m.dispose()).not.toThrow();
    expect(log).toContain('dispose:b');
  });
});

describe('SystemManager: an init that does not settle', () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  it('does not hold up the other systems; its dependants are blocked', async () => {
    const log = [];
    const out = quiet();
    const late = [];
    const m = new SystemManager({ log: out, initTimeout: 30, onLate: (rec) => late.push(rec.id) });
    m.add({ id: 'a', system: sys('a', log) });
    // e.g. `await fetch(...)` on a connection that stalls: a promise that never settles
    m.add({ id: 'stuck', system: sys('stuck', log, { init: () => new Promise(() => {}) }) });
    m.add({ id: 'needs', system: sys('needs', log, { deps: ['stuck'] }) });
    m.add({ id: 'c', system: sys('c', log, { after: ['stuck'] }) });
    const t0 = Date.now();
    await m.initAll({});
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(log).toEqual(['init:a', 'init:c']);
    expect(m.get('stuck').state).toBe('pending');
    expect(m.get('stuck').late).toBe(true);
    expect(m.get('stuck').error.message).toMatch(/^init has not finished after [\d.]+ s$/);
    expect(m.get('needs').state).toBe('blocked');
    expect(m.get('needs').error.message).toBe('dependency "stuck" is still initialising');
    expect(m.isReady('c')).toBe(true);
    expect(m.lateIds()).toEqual(['stuck']);
    expect(late).toEqual(['stuck']);
    expect(out.warn).toHaveBeenCalledTimes(1);
    expect(out.error).not.toHaveBeenCalled();
    const row = m.summary().find((s) => s.id === 'stuck');
    expect(row).toMatchObject({ state: 'pending', late: true, phase: 'init' });
    log.length = 0;
    m.update(0.016, {});
    expect(log).toEqual(['update:a', 'update:c']);
    // disposing with an init still running must not throw, and does not dispose what never started
    log.length = 0;
    m.dispose();
    expect(log).toEqual(['dispose:c', 'dispose:a']);
  });

  it('a slow init joins in when it is done, and what waited for it starts then, in order', async () => {
    const log = [];
    const ready = [];
    const m = new SystemManager({ log: quiet(), initTimeout: 20, onReady: (rec, late) => ready.push([rec.id, late]) });
    m.add({ id: 'c', system: sys('c', log, { deps: ['b'] }) });
    m.add({
      id: 'slow',
      system: sys('slow', log, {
        async init() {
          await sleep(80);
          log.push('init:slow');
        },
      }),
    });
    m.add({ id: 'b', system: sys('b', log, { deps: ['slow'] }) });
    m.add({ id: 'other', system: sys('other', log) });
    await m.initAll({});
    expect(log).toEqual(['init:other']);
    expect(m.get('b').state).toBe('blocked');
    expect(m.get('c').state).toBe('blocked');
    await m.whenSettled();
    expect(log).toEqual(['init:other', 'init:slow', 'init:b', 'init:c']);
    for (const id of ['slow', 'b', 'c', 'other']) expect(m.get(id).state, id).toBe('ready');
    expect(m.get('slow').late).toBe(false);
    expect(m.get('slow').error).toBeNull();
    // nothing of this counts as an error of the systems
    expect(m.summary().every((s) => s.errors === 0 && s.error === null)).toBe(true);
    expect(ready).toEqual([['other', false], ['slow', true], ['b', false], ['c', false]]);
    expect(m.lateIds()).toEqual([]);
    // update order is still the registration order
    log.length = 0;
    m.update(0.016, {});
    expect(log).toEqual(['update:c', 'update:slow', 'update:b', 'update:other']);
  });

  it('a slow init that fails in the end is failed, and its dependants stay blocked with the reason', async () => {
    const out = quiet();
    const m = new SystemManager({ log: out, initTimeout: 20 });
    m.add({
      id: 'slow',
      system: {
        id: 'slow',
        async init() {
          await sleep(60);
          throw new Error('404');
        },
      },
    });
    m.add({ id: 'b', system: { id: 'b', deps: ['slow'] } });
    await m.initAll({});
    await m.whenSettled();
    expect(m.get('slow').state).toBe('failed');
    expect(m.get('slow').error.message).toBe('404');
    expect(m.get('slow').late).toBe(false);
    expect(m.get('b').state).toBe('blocked');
    expect(m.get('b').error.message).toBe('dependency "slow" is failed');
    expect(out.error).toHaveBeenCalledTimes(1);
  });

  it('an init that finishes after dispose is disposed at once', async () => {
    const log = [];
    const m = new SystemManager({ log: quiet(), initTimeout: 20 });
    m.add({
      id: 'slow',
      system: sys('slow', log, {
        async init() {
          await sleep(60);
        },
      }),
    });
    await m.initAll({});
    m.dispose();
    await m.whenSettled();
    expect(log).toEqual(['dispose:slow']);
    expect(m.isReady('slow')).toBe(false);
  });

  it('initTimeout 0 waits for ever, as a synchronous init always does', async () => {
    const m = new SystemManager({ log: quiet(), initTimeout: 0 });
    m.add({ id: 'slow', system: { id: 'slow', init: () => sleep(40) } });
    await m.initAll({});
    expect(m.isReady('slow')).toBe(true);
  });
});

describe('loadSystems (src/systems.js)', () => {
  const registry = [
    { id: 'sky', path: './render/sky.js' },
    { id: 'tiles', path: './world/tiles.js' },
    { id: 'dev', path: './core/dev.js', optional: true },
    { id: 'roads', path: './world/roads.js' },
    { id: 'birds', path: './sim/birds.js' },
    { id: 'broken', path: './sim/broken.js' },
    { id: 'ui', path: './ui/ui.js' },
  ];
  const mod = (id, deps) => async () => ({ default: { id, deps } });
  const loaders = {
    './render/sky.js': mod('sky'),
    './world/tiles.js': mod('tiles', ['sky']),
    './core/dev.js': mod('dev'),
    './world/roads.js': mod('roads', ['tiles']),
    // './sim/birds.js' does not exist yet
    './sim/broken.js': async () => {
      throw new SyntaxError('Unexpected token }');
    },
    './ui/ui.js': async () => ({ notDefault: true }),
  };

  it('loads everything that is not optional, in registry order, guarding each import', async () => {
    const entries = await loadSystems({ systems: registry, loaders });
    expect(entries.map((e) => e.id)).toEqual(['sky', 'tiles', 'roads', 'birds', 'broken', 'ui']);
    const by = Object.fromEntries(entries.map((e) => [e.id, e]));
    expect(by.sky.system.id).toBe('sky');
    expect(by.birds.missing).toBe(true);
    expect(by.birds.error).toBeNull();
    expect(by.broken.error).toBeInstanceOf(SyntaxError);
    expect(by.broken.system).toBeNull();
    expect(by.ui.error.message).toMatch(/no default export/);
  });

  it('?systems= loads only the named systems plus their dependencies, recursively', async () => {
    const entries = await loadSystems({ systems: registry, loaders, only: ['roads'] });
    expect(entries.map((e) => e.id)).toEqual(['sky', 'tiles', 'roads']);
  });

  it('optional systems load when named or requested', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await loadSystems({ systems: registry, loaders, only: ['dev', 'nope'] })).map((e) => e.id)).toEqual(['dev']);
    expect(warn).toHaveBeenCalledTimes(1); // "nope" is unknown
    warn.mockRestore();
    const withOptional = await loadSystems({ systems: registry, loaders, optional: ['dev'] });
    expect(withOptional.map((e) => e.id)).toContain('dev');
  });

  it('feeds the manager: one broken module and one missing module leave the rest running', async () => {
    const entries = await loadSystems({ systems: registry, loaders });
    const m = new SystemManager({ log: quiet() });
    for (const e of entries) m.add(e);
    await m.initAll({});
    const states = Object.fromEntries(m.summary().map((s) => [s.id, s.state]));
    expect(states).toEqual({ sky: 'ready', tiles: 'ready', roads: 'ready', birds: 'missing', broken: 'failed', ui: 'failed' });
  });

  it('the real registry lists every system of the charter once, with the core systems present on disk', async () => {
    const ids = SYSTEMS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['sky', 'lighting', 'tiles', 'far', 'water', 'roads', 'bridges', 'props', 'barriers', 'signage', 'landmarks', 'player', 'nav', 'traffic', 'transit', 'pedestrians', 'carriages', 'birds', 'animals', 'boats', 'weather', 'post', 'audio', 'ui', 'debug']) {
      expect(ids).toContain(id);
    }
    // update order of the charter: sky first, player after the world layers, post after weather, debug last
    expect(ids.indexOf('sky')).toBe(0);
    expect(ids.indexOf('player')).toBeGreaterThan(ids.indexOf('landmarks'));
    expect(ids.indexOf('post')).toBeGreaterThan(ids.indexOf('weather'));
    expect(ids[ids.length - 1]).toBe('debug');
    const entries = await loadSystems({ only: ['player'] });
    expect(entries.map((e) => e.id)).toEqual(['player']);
    expect(entries[0].missing).toBe(false);
    expect(entries[0].error).toBeNull();
    expect(typeof entries[0].system.update).toBe('function');
  });
});
