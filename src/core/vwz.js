/**
 * Reader for the baked `.vwz` files (docs/data-format.md): a plain gzip stream of JSON.
 *
 * Some static hosts transparently decompress, so the reader checks the gzip magic bytes (1f 8b) and falls
 * back to parsing the bytes as JSON directly. Works on the main thread, in workers and in node 18+.
 *
 * Chunk files are large: fetch and parse them inside a worker task (import this module there) and return
 * typed arrays, instead of fetching on the main thread.
 */

/**
 * True when the bytes start with the gzip magic number.
 * @param {Uint8Array} bytes
 */
export function isGzip(bytes) {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/**
 * Decompress a gzip stream.
 * @param {Uint8Array|ArrayBuffer} bytes
 * @returns {Promise<Uint8Array>}
 */
export async function gunzip(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is not available in this browser');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Decode the bytes of a `.vwz` file into the JSON value.
 * @param {Uint8Array|ArrayBuffer} data
 * @returns {Promise<any>}
 */
export async function decodeVwz(data) {
  let bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (isGzip(bytes)) bytes = await gunzip(bytes);
  const text = new TextDecoder('utf-8').decode(bytes);
  try {
    return JSON.parse(text);
  } catch {
    // A dev server answers unknown paths with index.html: make that readable.
    throw new Error(`not a vwz file (starts with "${text.slice(0, 30).replace(/\s+/g, ' ')}")`);
  }
}

/**
 * Fetch and decode a `.vwz` file.
 * @param {string} url absolute URL (use `ctx.city.dataUrl(path)`; workers have no document to resolve against)
 * @param {{signal?: AbortSignal}} [opts]
 * @returns {Promise<any>}
 */
export async function fetchVwz(url, opts) {
  const res = await fetch(url, opts && opts.signal ? { signal: opts.signal } : undefined);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  try {
    return await decodeVwz(await res.arrayBuffer());
  } catch (err) {
    throw new Error(`${url}: ${err.message}`);
  }
}

/**
 * Fetch a plain JSON file with a clear error message.
 * @param {string} url
 * @param {{signal?: AbortSignal}} [opts]
 * @returns {Promise<any>}
 */
export async function fetchJson(url, opts) {
  const res = await fetch(url, opts && opts.signal ? { signal: opts.signal } : undefined);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    // A dev server answers unknown paths with index.html: make that readable.
    throw new Error(`${url}: not JSON (${text.slice(0, 40).replace(/\s+/g, ' ')}...)`);
  }
}
