import { describe, it, expect } from 'vitest';
import { ChunkStore, decodeTile } from '../src/world/chunks.js';

const encoder = new TextEncoder();

/**
 * A city of 2 x 2 chunks of 4 x 4 tiles, and a worker pool whose `tiles.loadChunk` answers are under the
 * test's control: every call waits until the test settles it with `ok(url)` or `fail(url, error)`.
 */
function setup(opts = {}) {
  let clock = 0;
  const calls = [];
  const city = {
    hasChunk: (key) => ['0_0', '0_1', '1_0', '1_1', '2_0', '3_0'].includes(key),
    chunkUrl: (key) => `chunks/${key}.vwz`,
    hasTile: (i, j) => i >= 0 && j >= 0 && i < 16 && j < 8,
    chunkKeyOf: (i, j) => `${Math.floor(i / 4)}_${Math.floor(j / 4)}`,
  };
  const workers = {
    call(name, args, o) {
      expect(name).toBe('tiles.loadChunk');
      return new Promise((resolve, reject) => calls.push({ url: args.url, opts: o, resolve, reject }));
    },
  };
  const store = new ChunkStore({ city, workers, now: () => clock, ...opts });
  const pending = (url) => calls.filter((c) => c.url === url && !c.done);
  const ok = (url, bytes = 1000) => {
    const key = url.match(/chunks\/(.*)\.vwz/)[1];
    const [ci, cj] = key.split('_').map(Number);
    const keys = [];
    const tiles = [];
    for (let i = ci * 4; i < ci * 4 + 4; i++) {
      for (let j = cj * 4; j < cj * 4 + 4; j++) {
        if (i === ci * 4 && j === cj * 4 + 3) continue; // one tile of every chunk has no content
        keys.push(`${i}_${j}`);
        tiles.push(encoder.encode(JSON.stringify({ i, j })));
      }
    }
    for (const c of pending(url)) {
      c.done = true;
      c.resolve({ keys, tiles, bytes, ms: 1 });
    }
  };
  const fail = (url, error = new Error('HTTP 404')) => {
    for (const c of pending(url)) {
      c.done = true;
      c.reject(error);
    }
  };
  return {
    store,
    calls,
    ok,
    fail,
    advance: (ms) => {
      clock += ms;
    },
    get now() {
      return clock;
    },
  };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('ChunkStore', () => {
  it('fetches a chunk once for all its tiles and hands out the bytes of each', async () => {
    const t = setup();
    const a = t.store.tileBytes(1, 2, { priority: 5 });
    const b = t.store.tileData(2, 1);
    const c = t.store.tileBytes(0, 3); // the empty tile of chunk 0_0
    await tick();
    expect(t.calls.length).toBe(1);
    expect(t.calls[0].opts.priority).toBe(1e6 + 5); // chunks go before mesh builds
    expect(t.calls[0].opts.timeout).toBeGreaterThan(30000); // a download gets more time than a build
    t.ok('chunks/0_0.vwz');
    expect(decodeTile(await a)).toEqual({ i: 1, j: 2 });
    expect(await b).toEqual({ i: 2, j: 1 });
    expect(await c).toBe(null);
    expect(t.store.peek(1, 2)).toBeInstanceOf(Uint8Array);
    expect(t.store.peek(0, 3)).toBe(null);
    expect(t.store.peek(5, 1)).toBe(undefined); // chunk 1_0 is not loaded
    // in memory now: no second request
    await t.store.tileBytes(3, 3);
    expect(t.calls.length).toBe(1);
    // outside the city, or a chunk the city does not have: nothing is fetched
    expect(await t.store.tileBytes(-1, 0)).toBe(null);
    expect(await t.store.load('9_9')).toEqual(new Map());
    expect(t.calls.length).toBe(1);
    expect(t.store.stats()).toMatchObject({ cached: 1, inflight: 0, fetched: 1, failed: 0, failing: 0, bytes: 1000 });
  });

  it('keeps the most recently used chunks, by count and by bytes', async () => {
    const t = setup({ maxChunks: 2, maxBytes: 2500 });
    const get = async (key, bytes = 1000) => {
      const p = t.store.load(key);
      await tick();
      t.ok(`chunks/${key}.vwz`, bytes);
      return p;
    };
    await get('0_0');
    await get('0_1');
    await t.store.load('0_0'); // a hit makes 0_0 the most recent
    await get('1_0'); // over the count: the least recently used (0_1) goes
    expect(t.store.peek(0, 4)).toBe(undefined);
    expect(t.store.peek(0, 0)).not.toBe(undefined);
    expect(t.store.peek(4, 0)).not.toBe(undefined);
    expect(t.store.stats().bytes).toBe(2000);
    // over the bytes: older chunks go, but the one asked for last always stays, however big
    await get('1_1', 2000);
    expect(t.store.stats()).toMatchObject({ cached: 1, bytes: 2000 });
    await get('2_0', 9000);
    expect(t.store.stats()).toMatchObject({ cached: 1, bytes: 9000 });
    expect(t.store.peek(8, 0)).not.toBe(undefined);
    t.store.clear();
    expect(t.store.stats()).toMatchObject({ cached: 0, bytes: 0 });
  });

  it('remembers a chunk that failed: one request per round, waits that double up to a minute', async () => {
    const t = setup();
    const url = 'chunks/1_0.vwz';
    // 16 tiles ask at once: one request, and all of them fail with the same error
    const asks = [];
    for (let i = 4; i < 8; i++) for (let j = 0; j < 4; j++) asks.push(t.store.tileBytes(i, j).catch((e) => e));
    await tick();
    expect(t.calls.length).toBe(1);
    t.fail(url);
    const errors = await Promise.all(asks);
    expect(new Set(errors).size).toBe(1);
    expect(errors[0].message).toBe('HTTP 404');
    expect(errors[0].chunk).toBe('1_0');
    expect(errors[0].retryAt).toBe(5000);
    expect(t.store.stats()).toMatchObject({ failed: 1, failing: 1, inflight: 0 });

    // before the retry time every request fails at once, without a fetch
    t.advance(4999);
    await expect(t.store.tileBytes(5, 1)).rejects.toBe(errors[0]);
    expect(t.calls.length).toBe(1);
    // other chunks are not affected
    const other = t.store.tileBytes(0, 0);
    await tick();
    t.ok('chunks/0_0.vwz');
    expect(await other).toBeInstanceOf(Uint8Array);
    expect(t.calls.length).toBe(2);

    // then one new request, and the wait doubles with every failure, up to 60 s
    const waits = [];
    t.advance(errors[0].retryAt - t.now);
    for (let k = 0; k < 6; k++) {
      const at = t.now;
      const p = t.store.tileBytes(6, 2).catch((e) => e);
      await tick();
      t.fail(url, new Error(`HTTP 503 #${k}`));
      const err = await p;
      waits.push(err.retryAt - at);
      t.advance(err.retryAt - t.now);
    }
    expect(waits).toEqual([10000, 20000, 40000, 60000, 60000, 60000]);
    expect(t.calls.filter((c) => c.url === url).length).toBe(7);

    // it comes back: served, and forgotten as a failure
    const p = t.store.tileBytes(6, 2);
    await tick();
    t.ok(url);
    expect(decodeTile(await p)).toEqual({ i: 6, j: 2 });
    expect(t.store.stats()).toMatchObject({ failing: 0, failed: 7, fetched: 2 });
  });

  it('a worker timeout is a failure like any other', async () => {
    const t = setup();
    const p = t.store.load('3_0').catch((e) => e);
    await tick();
    const timeout = new Error('worker task "tiles.loadChunk" did not answer within 90 s');
    timeout.name = 'TimeoutError';
    t.fail('chunks/3_0.vwz', timeout);
    const err = await p;
    expect(err.name).toBe('TimeoutError');
    expect(err.retryAt).toBe(5000);
    // clear() forgets the failure: the next request fetches again
    t.store.clear();
    t.store.load('3_0').catch(() => {});
    await tick();
    expect(t.calls.length).toBe(2);
  });
});
