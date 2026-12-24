import { describe, it, expect } from 'vitest';
import { WorkerPool, defaultPoolSize } from '../src/core/workers.js';
import { collectTransferables, resolveTask, taskModules } from '../src/workers/registry.js';

// Node has no Web Worker: the pool runs the very same task modules inline, which is what these tests cover.
// The real worker path (dev server and production build) is covered by `npm run check`.

describe('worker task registry', () => {
  it('discovers task modules and resolves "<module>.<export>"', async () => {
    expect(taskModules()).toContain('core');
    const ping = await resolveTask('core.ping');
    expect(ping({ a: 1 })).toEqual({ echo: { a: 1 }, worker: false });
  });

  it('gives clear errors for bad names', async () => {
    await expect(resolveTask('core')).rejects.toThrow(/expected "<module>.<function>"/);
    await expect(resolveTask('nothing.here')).rejects.toThrow(/no module src\/workers\/tasks\/nothing.js/);
    await expect(resolveTask('core.nothing')).rejects.toThrow(/has no export "nothing"/);
  });

  it('collects every ArrayBuffer of a result once', () => {
    const shared = new Float32Array(8);
    const idx = new Uint32Array(4);
    const result = {
      positions: shared,
      again: new Float32Array(shared.buffer, 4, 2), // view of the same buffer
      nested: { index: idx, list: [{ raw: new ArrayBuffer(16) }] },
      numbers: [1, 2, 3],
      empty: new Uint8Array(0),
      text: 'x',
      map: new Map([['k', new Int16Array(2)]]),
    };
    const list = collectTransferables(result);
    expect(list.length).toBe(4);
    expect(list).toContain(shared.buffer);
    expect(list).toContain(idx.buffer);
    expect(collectTransferables(null)).toEqual([]);
    expect(collectTransferables(5)).toEqual([]);
  });
});

describe('WorkerPool (inline mode)', () => {
  it('sizes itself to the machine', () => {
    expect(defaultPoolSize()).toBeGreaterThanOrEqual(1);
    expect(defaultPoolSize()).toBeLessThanOrEqual(8);
    expect(new WorkerPool({ size: 3 }).size).toBe(3);
  });

  it('calls tasks and returns their results', async () => {
    const pool = new WorkerPool();
    expect(pool.inline).toBe(true);
    const r = await pool.call('core.noise', { count: 100, seed: 1 });
    expect(r.values).toBeInstanceOf(Float32Array);
    expect(r.values.length).toBe(100);
    expect(r.sum).toBeGreaterThan(30);
    expect(r.sum).toBeLessThan(70);
    const again = await pool.call('core.noise', { count: 100, seed: 1 });
    expect(Array.from(again.values)).toEqual(Array.from(r.values)); // deterministic
    expect(pool.pending).toBe(0);
    expect(pool.stats()).toMatchObject({ completed: 2, failed: 0, inline: true });
  });

  it('propagates task errors as rejected promises with the original error', async () => {
    const pool = new WorkerPool();
    await expect(pool.call('core.fail', { message: 'boom' })).rejects.toMatchObject({ name: 'RangeError', message: 'boom' });
    await expect(pool.call('nothing.here')).rejects.toThrow(/no module/);
    expect(pool.stats().failed).toBe(2);
    await expect(pool.call('core.ping', 1)).resolves.toEqual({ echo: 1, worker: false }); // still usable
  });

  it('rejects aborted calls with AbortError', async () => {
    const pool = new WorkerPool();
    const already = new AbortController();
    already.abort();
    await expect(pool.call('core.ping', 1, { signal: already.signal })).rejects.toMatchObject({ name: 'AbortError' });
    const ac = new AbortController();
    const p = pool.call('core.ping', 2, { signal: ac.signal });
    ac.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(pool.stats().failed).toBe(0); // aborts are not failures
  });

  it('broadcast runs the task and resolves with one result per worker', async () => {
    const pool = new WorkerPool();
    await expect(pool.broadcast('core.ping', { setup: true })).resolves.toEqual([{ echo: { setup: true }, worker: false }]);
  });

  it('refuses work after dispose', async () => {
    const pool = new WorkerPool();
    pool.dispose();
    await expect(pool.call('core.ping', 1)).rejects.toThrow(/disposed/);
  });
});

/**
 * A stand-in for a Web Worker that runs the real task registry and speaks the protocol of
 * src/workers/worker.js, with switches for the ways a worker goes wrong.
 */
class FakeWorker {
  constructor(log) {
    this.onmessage = null;
    this.onerror = null;
    this.terminated = false;
    /** true: swallows every message, like a worker that died without an error event */
    this.dead = false;
    /** milliseconds every answer is delayed by */
    this.delay = 0;
    this.received = [];
    log.push(this);
    // the script loads, says "ready", and only then looks at its messages
    this.chain = new Promise((r) => setTimeout(r, 0)).then(() => this.emit({ ready: true }));
  }

  emit(data) {
    if (!this.terminated && !this.dead && this.onmessage) this.onmessage({ data });
  }

  postMessage(msg) {
    this.received.push(msg.name);
    if (this.terminated || this.dead) return;
    this.chain = this.chain.then(async () => {
      let answer;
      try {
        const fn = await resolveTask(msg.name);
        answer = { id: msg.id, ok: true, result: await fn(msg.args) };
      } catch (err) {
        answer = { id: msg.id, ok: false, error: { name: err.name, message: err.message, stack: err.stack } };
      }
      if (this.delay) await new Promise((r) => setTimeout(r, this.delay));
      this.emit(answer);
    });
  }

  terminate() {
    this.terminated = true;
  }

  crash(message) {
    if (this.onerror) this.onerror({ message, preventDefault() {} });
  }
}

function fakePool(opts = {}) {
  const workers = [];
  const pool = new WorkerPool({ size: 2, taskTimeout: 40, ...opts, spawn: () => new FakeWorker(workers) });
  return { pool, workers };
}

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

describe('WorkerPool (with workers)', () => {
  it('runs tasks in workers, at most one per worker, best priority first', async () => {
    const { pool, workers } = fakePool();
    expect(pool.inline).toBe(false);
    const all = ['a', 'b', 'c', 'd', 'e'].map((tag) => pool.call('core.ping', tag));
    expect(pool.stats()).toMatchObject({ alive: 2, running: 2, queued: 3 });
    expect((await Promise.all(all)).map((r) => r.echo)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(workers.length).toBe(2);
    expect(pool.pending).toBe(0);
    expect(pool.stats()).toMatchObject({ completed: 5, failed: 0, timedOut: 0 });
    pool.dispose();
    expect(workers.every((w) => w.terminated)).toBe(true);

    // one worker: the first task starts at once, the queue behind it is taken best first, then oldest first
    const one = fakePool({ size: 1 });
    const order = [];
    const run = (tag, priority) => one.pool.call('core.ping', tag, { priority }).then((r) => order.push(r.echo));
    await Promise.all([run('first', 0), run('b', 0), run('low', -5), run('high', 9), run('mid', 3), run('b2', 0)]);
    expect(order).toEqual(['first', 'high', 'mid', 'b', 'b2', 'low']);
    // a priority that is a function is asked when a worker is free, not when the task was given
    order.length = 0;
    let near = 'x';
    const live = (tag) => run(tag, () => (tag === near ? 10 : -10));
    const jobs = [run('first', 0), live('x'), live('y'), run('b', 0)];
    near = 'y';
    await Promise.all(jobs);
    expect(order).toEqual(['first', 'y', 'b', 'x']);
    one.pool.dispose();
  });

  it('a worker that stops answering is replaced; its task rejects with a TimeoutError', async () => {
    const err = console.error;
    const said = [];
    console.error = (...a) => said.push(a.join(' '));
    try {
      const { pool, workers } = fakePool({ size: 1 });
      await expect(pool.call('core.ping', 1)).resolves.toMatchObject({ echo: 1 });
      workers[0].dead = true; // e.g. killed by the browser under memory pressure: no error event, no answer
      const lost = pool.call('core.ping', 2);
      const waiting = pool.call('core.ping', 3); // queued behind it
      expect(pool.pending).toBe(2);
      await expect(lost).rejects.toMatchObject({ name: 'TimeoutError', message: 'worker task "core.ping" did not answer within 0 s', task: 'core.ping' });
      // the queued task runs on a fresh worker
      await expect(waiting).resolves.toMatchObject({ echo: 3 });
      expect(workers.length).toBe(2);
      expect(workers[0].terminated).toBe(true);
      expect(pool.pending).toBe(0);
      expect(pool.stats()).toMatchObject({ alive: 1, running: 0, queued: 0, timedOut: 1, failed: 1 });
      expect(said.length).toBe(1);
      expect(said[0]).toMatch(/no answer to "core.ping"/);
      pool.dispose();
    } finally {
      console.error = err;
    }
  });

  it('the time limit can be set per task and does not count the time in the queue', async () => {
    const err = console.error;
    console.error = () => {};
    try {
      const { pool, workers } = fakePool({ size: 1, taskTimeout: 30 });
      await pool.call('core.ping', 0);
      workers[0].delay = 60; // slower than the default limit
      const quick = pool.call('core.ping', 1);
      // a download gets more time; it waits in the queue for the whole of the first task
      const patient = pool.call('core.ping', 2, { timeout: 500 });
      await expect(quick).rejects.toMatchObject({ name: 'TimeoutError' });
      workers[1].delay = 60;
      await expect(patient).resolves.toMatchObject({ echo: 2 });
      expect(pool.stats().timedOut).toBe(1);
      // 0 switches the limit off
      const never = fakePool({ size: 1, taskTimeout: 0 });
      never.workers.length = 0;
      const p = never.pool.call('core.ping', 3);
      never.workers[0].delay = 80;
      await expect(p).resolves.toMatchObject({ echo: 3 });
      pool.dispose();
      never.pool.dispose();
    } finally {
      console.error = err;
    }
  });

  it('an aborted task in a dead worker frees its worker when the limit passes', async () => {
    const err = console.error;
    console.error = () => {};
    try {
      const { pool, workers } = fakePool({ size: 1 });
      await pool.call('core.ping', 0);
      workers[0].dead = true;
      const ac = new AbortController();
      const p = pool.call('core.ping', 1, { signal: ac.signal });
      ac.abort();
      await expect(p).rejects.toMatchObject({ name: 'AbortError' });
      expect(pool.pending).toBe(1); // the worker still counts as running it
      await tick(80);
      expect(pool.pending).toBe(0);
      await expect(pool.call('core.ping', 2)).resolves.toMatchObject({ echo: 2 });
      expect(pool.stats()).toMatchObject({ failed: 0, timedOut: 1 });
      pool.dispose();
    } finally {
      console.error = err;
    }
  });

  it('a running task that is aborted has its answer dropped, and the worker goes on', async () => {
    const { pool, workers } = fakePool({ size: 1, taskTimeout: 1000 });
    await pool.call('core.ping', 0);
    workers[0].delay = 20;
    const ac = new AbortController();
    const p = pool.call('core.ping', 1, { signal: ac.signal });
    const next = pool.call('core.ping', 2);
    ac.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    await expect(next).resolves.toMatchObject({ echo: 2 });
    expect(workers.length).toBe(1);
    expect(pool.stats()).toMatchObject({ completed: 2, failed: 0 });
    pool.dispose();
  });

  it('a worker that crashes rejects its task and is replaced', async () => {
    const err = console.error;
    console.error = () => {};
    try {
      const { pool, workers } = fakePool({ size: 1, taskTimeout: 1000 });
      await pool.call('core.ping', 0);
      workers[0].delay = 50;
      const p = pool.call('core.ping', 1);
      const queued = pool.call('core.ping', 2);
      workers[0].crash('out of memory');
      await expect(p).rejects.toThrow(/worker crashed while running "core.ping": out of memory/);
      await expect(queued).resolves.toMatchObject({ echo: 2 });
      expect(workers.length).toBe(2);
      expect(pool.inline).toBe(false);
      pool.dispose();
    } finally {
      console.error = err;
    }
  });

  it('a worker script that does not load switches the pool to inline mode without losing a task', async () => {
    const warn = console.warn;
    console.warn = () => {};
    try {
      const { pool, workers } = fakePool({ size: 1, taskTimeout: 1000 });
      const p = pool.call('core.ping', 1);
      workers[0].dead = true; // never says "ready"
      workers[0].crash('Failed to fetch dynamically imported module');
      await expect(p).resolves.toEqual({ echo: 1, worker: false });
      expect(pool.inline).toBe(true);
      await expect(pool.call('core.ping', 2)).resolves.toMatchObject({ echo: 2 });
      pool.dispose();
    } finally {
      console.warn = warn;
    }
  });

  it('a replacement worker runs every broadcast before its first task', async () => {
    const err = console.error;
    console.error = () => {};
    try {
      const { pool, workers } = fakePool({ size: 1 });
      await pool.call('core.ping', 0);
      await pool.broadcast('core.ping', { setup: 1 });
      workers[0].dead = true;
      // a broadcast stuck in the dead worker resolves when that worker is replaced
      const stuck = pool.broadcast('core.ping', { setup: 2 });
      await expect(pool.call('core.ping', 1)).rejects.toMatchObject({ name: 'TimeoutError' });
      await expect(stuck).resolves.toEqual([undefined]);
      await pool.call('core.noise', { count: 1 });
      expect(workers[1].received).toEqual(['core.ping', 'core.ping', 'core.noise']);
      pool.dispose();
    } finally {
      console.error = err;
    }
  });

  it('keeps the time of every task name from hand-over to answer', async () => {
    const { pool, workers } = fakePool({ size: 1, taskTimeout: 1000 });
    await pool.call('core.ping', 0);
    workers[0].delay = 30;
    await Promise.all([pool.call('core.ping', 1), pool.call('core.noise', { count: 4, seed: 1 })]);
    const t = pool.taskStats();
    expect(t['core.ping'].n).toBe(2);
    expect(t['core.noise'].n).toBe(1);
    // the second task waited in the queue for the first: that time is not counted
    expect(t['core.noise'].max).toBeGreaterThanOrEqual(25);
    expect(t['core.noise'].max).toBeLessThan(200);
    // avg and ms are rounded separately
    expect(Math.abs(t['core.ping'].avg - t['core.ping'].ms / 2)).toBeLessThanOrEqual(1);
    pool.dispose();
  });

  it('dispose rejects what is queued and running', async () => {
    const { pool, workers } = fakePool({ size: 1, taskTimeout: 1000 });
    await pool.call('core.ping', 0);
    workers[0].delay = 50;
    const a = pool.call('core.ping', 1);
    const b = pool.call('core.ping', 2);
    pool.dispose();
    await expect(a).rejects.toThrow(/disposed/);
    await expect(b).rejects.toThrow(/disposed/);
    await tick(80); // the timer of the running task must be gone: nothing fires after dispose
    expect(pool.stats().timedOut).toBe(0);
  });
});
