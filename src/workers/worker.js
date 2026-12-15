/**
 * Worker entry point of the pool (`src/core/workers.js`). Not imported by anything else.
 *
 * Protocol: the pool posts `{ id, name, args }`; the worker answers `{ id, ok: true, result }` (ArrayBuffers
 * transferred) or `{ id, ok: false, error: { name, message, stack } }`. `{ ready: true }` is posted once the
 * module has loaded. Messages are handled strictly one after another, so a broadcast sent before a task is
 * guaranteed to have finished when the task starts.
 */
import { resolveTask, collectTransferables } from './registry.js';

let chain = Promise.resolve();

async function handle(msg) {
  const { id, name, args } = msg;
  try {
    const fn = await resolveTask(name);
    const result = await fn(args);
    self.postMessage({ id, ok: true, result }, collectTransferables(result));
  } catch (err) {
    const error =
      err instanceof Error
        ? { name: err.name, message: err.message, stack: err.stack }
        : { name: 'Error', message: String(err), stack: '' };
    self.postMessage({ id, ok: false, error });
  }
}

self.onmessage = (e) => {
  chain = chain.then(() => handle(e.data));
};

self.postMessage({ ready: true });
