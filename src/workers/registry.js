/**
 * Registry of worker tasks.
 *
 * Every file `src/workers/tasks/<name>.js` is a task module; each of its named exports is a task called as
 * `ctx.workers.call('<name>.<export>', args)`. Modules are discovered with `import.meta.glob` and imported
 * lazily on first use, so adding a file is all it takes, and a broken module only breaks its own tasks.
 *
 * Rules for task functions:
 * - signature `(args) => result | Promise<result>`; they run inside a Web Worker: no DOM, no three.js scene;
 * - pure with respect to the page: all input comes through `args` (structured clone), all output through the
 *   return value. Module-level caches inside the worker are fine (each worker has its own copy);
 * - return typed arrays for anything big: every ArrayBuffer found in the result is *transferred*, not copied;
 * - they may import `src/core/geo.js`, `rng.js`, `vwz.js`, earcut, clipper-lib and other DOM-free modules.
 */

const modules = import.meta.glob('./tasks/*.js');

/** @type {Map<string, Promise<Object>>} */
const loaded = new Map();

/** Names of the task modules that exist. @returns {string[]} */
export function taskModules() {
  return Object.keys(modules).map((p) => p.slice('./tasks/'.length, -'.js'.length));
}

/**
 * Resolve `'<module>.<export>'` to the function.
 * @param {string} name
 * @returns {Promise<Function>}
 */
export async function resolveTask(name) {
  const dot = name.indexOf('.');
  if (dot <= 0) throw new Error(`worker task "${name}": expected "<module>.<function>"`);
  const mod = name.slice(0, dot);
  const fn = name.slice(dot + 1);
  let p = loaded.get(mod);
  if (!p) {
    const load = modules[`./tasks/${mod}.js`];
    if (!load) throw new Error(`worker task "${name}": no module src/workers/tasks/${mod}.js`);
    p = load();
    loaded.set(mod, p);
    // A failed import is not cached, so a fixed file works after hot reload.
    p.catch(() => loaded.delete(mod));
  }
  const m = await p;
  if (typeof m[fn] !== 'function') throw new Error(`worker task "${name}": module "${mod}" has no export "${fn}"`);
  return m[fn];
}

/**
 * Collect the ArrayBuffers of a task result so they can be transferred instead of copied.
 * Walks plain objects, arrays, Maps and Sets; arrays of primitives are skipped without scanning.
 * @param {any} value
 * @param {Set<ArrayBuffer>} [found]
 * @param {number} [depth]
 * @returns {ArrayBuffer[]}
 */
export function collectTransferables(value, found = new Set(), depth = 0) {
  walk(value, found, depth);
  return [...found];
}

function walk(v, found, depth) {
  if (v === null || typeof v !== 'object' || depth > 8) return;
  if (v instanceof ArrayBuffer) {
    if (v.byteLength > 0) found.add(v);
    return;
  }
  if (ArrayBuffer.isView(v)) {
    if (v.buffer instanceof ArrayBuffer && v.buffer.byteLength > 0) found.add(v.buffer);
    return;
  }
  if (Array.isArray(v)) {
    if (v.length === 0) return;
    const t = typeof v[0];
    if (t === 'number' || t === 'string' || t === 'boolean') return; // array of primitives: nothing to find
    for (let i = 0; i < v.length; i++) walk(v[i], found, depth + 1);
    return;
  }
  if (v instanceof Map) {
    for (const x of v.values()) walk(x, found, depth + 1);
    return;
  }
  if (v instanceof Set) {
    for (const x of v) walk(x, found, depth + 1);
    return;
  }
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return;
  for (const k in v) walk(v[k], found, depth + 1);
}
