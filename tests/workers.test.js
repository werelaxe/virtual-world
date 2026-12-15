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
