/**
 * Core worker tasks: small utilities and the self-test of the pool.
 * Called as `ctx.workers.call('core.<export>', args)`.
 */
import { fetchVwz } from '../../core/vwz.js';
import { hash32 } from '../../core/rng.js';

/**
 * Round trip check. Returns the argument and where it ran.
 * @param {any} args
 * @returns {{echo: any, worker: boolean}}
 */
export function ping(args) {
  return { echo: args, worker: typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope };
}

/**
 * Self-test: fills a typed array off the main thread. The buffer is transferred back.
 * @param {{count: number, seed?: number}} args
 * @returns {{values: Float32Array, sum: number}}
 */
export function noise(args) {
  const n = args.count | 0;
  const values = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    values[i] = hash32(i + (args.seed | 0) * 7919) / 4294967296;
    sum += values[i];
  }
  return { values, sum };
}

/**
 * Self-test: always throws, to check that errors reach the caller as rejected promises.
 * @param {{message?: string}} [args]
 */
export function fail(args) {
  throw new RangeError((args && args.message) || 'core.fail was called');
}

/**
 * Fetch and decode a `.vwz` file off the main thread and return the parsed JSON.
 * Convenient for small files (nav, far). For chunks prefer a dedicated task that builds typed arrays in the
 * worker: a big JSON tree is slow to copy back.
 * @param {{url: string}} args absolute URL (`ctx.city.dataUrl(path)`)
 * @returns {Promise<any>}
 */
export function loadVwz(args) {
  return fetchVwz(args.url);
}
