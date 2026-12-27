/**
 * The index of the photo surfaces of a city, `data/<city>/photos/index.json` (scripts/pack-photos.py, docs/data-format.md).
 * DOM-free. The game reads it on the main thread (photos.js `PhotoIndex`) and hands a model's entry to the worker with
 * the build call; `readPhotoIndex` is for Node, where the tests and the start table build models without a server.
 */

/** @type {Map<string, Promise<Object|null>>} */
const read = new Map();

/** Is this an index a model can be built from? (version 1, a table of landmarks) */
export function validPhotoIndex(index) {
  return !!index && index.version === 1 && !!index.landmarks && typeof index.landmarks === 'object';
}

/**
 * @param {string} city
 * @returns {Promise<Object|null>} the index, or null when there is none (a city without photo surfaces), it cannot be
 *   read or this is not Node
 */
export function readPhotoIndex(city) {
  if (!read.has(city)) {
    read.set(
      city,
      (async () => {
        // (not in a browser or a worker: there the entry comes with the call)
        if (import.meta.env?.SSR === false || typeof process === 'undefined' || !process.versions || !process.versions.node) return null;
        try {
          const { readFile } = await import('node:fs/promises');
          const { join } = await import('node:path');
          const index = JSON.parse(await readFile(join(process.cwd(), 'public', 'data', String(city).replace(/[^a-z0-9_-]/gi, ''), 'photos', 'index.json'), 'utf8'));
          return validPhotoIndex(index) ? index : null;
        } catch {
          return null;
        }
      })(),
    );
  }
  return read.get(city);
}
