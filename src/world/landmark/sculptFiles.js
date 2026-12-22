/**
 * Reading the files of the sculpted statues (`.vws`, sculptFormat.js).
 *
 * `readSculpt(url)` reads one file: `fetch` in the browser, the file system in Node (tests and tools build models
 * without a server). `buildLandmark` (build.js) uses it for every file its caller did not pass in.
 *
 * `SculptStore` is what the landmark system uses. It downloads on the main thread, so that no worker waits for the
 * network, and it never fails: `get` answers with the bytes, or with null when they are not here within the time given
 * and the model has to be built without them. The rules:
 * - a download that brings no bytes for STALL_S seconds is given up; LIMIT of them run at a time;
 * - after a failure (HTTP error, no network, a damaged file: `reject`) the file is not asked for again before a pause
 *   that starts at RETRY_S[0] and doubles up to RETRY_S[1] seconds; the browser cache is passed by then;
 * - what has arrived is kept up to KEEP_BYTES, oldest first out: a change of the quality or a walk round the garden
 *   does not download it again.
 */

const STALL_S = 20;
const LIMIT = 2;
const RETRY_S = [5, 300];
const KEEP_BYTES = 12e6;

/**
 * @param {URL|string} url
 * @param {{signal?: AbortSignal, fresh?: boolean, onBytes?: (n: number) => void}} [o] `fresh`: pass the browser cache
 * @returns {Promise<Uint8Array>}
 */
export async function readSculpt(url, o = {}) {
  const href = String(url);
  if (href.startsWith('file:') && import.meta.env?.SSR !== false) {
    const { readFile } = await import('node:fs/promises');
    return new Uint8Array(await readFile(new URL(href)));
  }
  const res = await fetch(href, { signal: o.signal, priority: 'low', ...(o.fresh ? { cache: 'reload' } : null) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!res.body || !o.onBytes) return new Uint8Array(await res.arrayBuffer());
  const parts = [];
  let size = 0;
  for (const reader = res.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    o.onBytes(size);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/**
 * Call `fn` after `s` seconds, counted in ten steps: when the main thread was busy for long (the city is being built),
 * the answers that came meanwhile are heard before the time is up.
 * @returns {() => void} cancels it
 */
function after(s, fn) {
  let left = 10, timer = 0;
  const step = () => (left-- > 0 ? (timer = setTimeout(step, s * 100)) : fn());
  step();
  return () => clearTimeout(timer);
}

/** @typedef {{key: string, url: URL|string}} Wanted see `sculptFiles` (sculpt.js) */

export class SculptStore {
  /**
   * @param {{read?: typeof readSculpt, now?: () => number, onBusy?: (busy: boolean) => void, warn?: (text: string) => void}} [o]
   *   `now` in seconds; `onBusy` is told when the first download starts and the last one ends
   */
  constructor(o = {}) {
    this.read = o.read || readSculpt;
    this.now = o.now || (() => performance.now() / 1000);
    this.onBusy = o.onBusy || (() => {});
    this.warn = o.warn || ((t) => console.warn(t));
    /** @type {Map<string, {bytes: Uint8Array|null, loading: Promise<void>|null, fails: number, retryAt: number, abort: AbortController|null, told: boolean}>} */
    this.files = new Map();
    this.queue = [];
    this.running = 0;
    this.disposed = false;
  }

  entry(url) {
    const id = String(url);
    let f = this.files.get(id);
    if (!f) this.files.set(id, (f = { bytes: null, loading: null, fails: 0, retryAt: 0, abort: null, told: false }));
    return f;
  }

  /** The bytes if they are here, else null (starts nothing). @param {URL|string} url */
  peek(url) {
    const f = this.files.get(String(url));
    return f ? f.bytes : null;
  }

  /** Is there a point in asking for this file now? (it is here, on its way, or its pause is over) */
  ready(url) {
    const f = this.files.get(String(url));
    return !f || !!f.bytes || (!f.loading && this.now() >= f.retryAt);
  }

  /**
   * @param {Wanted} want
   * @param {{patience?: number, signal?: AbortSignal}} [o] `patience`: seconds to wait for a download (default: as long
   *   as it takes); it goes on after that, for the next caller. `signal`: stop waiting
   * @returns {Promise<Uint8Array|null>} never rejects
   */
  async get(want, o = {}) {
    const f = this.entry(want.url);
    if (!f.bytes && !f.loading) {
      if (this.disposed || this.now() < f.retryAt) return null;
      f.loading = this.load(want, f);
    }
    if (f.loading) {
      const waits = [f.loading];
      let enough = null, stop = null;
      if (Number.isFinite(o.patience)) waits.push(new Promise((r) => (enough = after(o.patience, r))));
      if (o.signal) waits.push(new Promise((r) => (o.signal.aborted ? r() : o.signal.addEventListener('abort', (stop = r), { once: true }))));
      await Promise.race(waits);
      if (enough) enough();
      if (stop) o.signal.removeEventListener('abort', stop);
    }
    if (f.bytes) {
      // the last used goes to the end of the map
      this.files.delete(String(want.url));
      this.files.set(String(want.url), f);
    }
    return f.bytes;
  }

  /** The bytes turned out to be damaged: forget them, ask again after a pause. @param {Wanted} want @param {string} why */
  reject(want, why) {
    const f = this.entry(want.url);
    if (!f.bytes) return;
    f.bytes = null;
    this.failed(want, f, why);
  }

  /** The bytes were good: the next failure starts with the short pause again. @param {Wanted} want */
  accept(want) {
    const f = this.files.get(String(want.url));
    if (f && f.bytes) f.fails = 0;
  }

  failed(want, f, why) {
    const pause = Math.min(RETRY_S[1], RETRY_S[0] * 2 ** f.fails);
    f.fails++;
    f.retryAt = this.now() + pause;
    // one line a file, not one a try
    if (f.fails === 1 && !f.told) {
      f.told = true;
      this.warn(`[landmarks] sculpt ${want.key}: ${why}; the plain figure stands in, asked again in ${pause} s`);
    }
  }

  async load(want, f) {
    if (this.running >= LIMIT) await new Promise((r) => this.queue.push(r));
    if (this.running++ === 0) this.onBusy(true);
    f.abort = new AbortController();
    const { abort } = f;
    let stalled = null;
    const watch = () => {
      if (stalled) stalled();
      stalled = after(STALL_S, () => abort.abort(new Error(`no data for ${STALL_S} s`)));
    };
    try {
      if (this.disposed) return;
      watch();
      const bytes = await this.read(want.url, { signal: f.abort.signal, fresh: f.fails > 0, onBytes: watch });
      if (this.disposed) return;
      if (!bytes || !bytes.length) throw new Error('empty answer');
      f.bytes = bytes;
      this.trim(f);
    } catch (err) {
      const why = f.abort.signal.aborted && f.abort.signal.reason ? f.abort.signal.reason : err;
      if (!this.disposed) this.failed(want, f, why && why.message ? why.message : String(why));
    } finally {
      if (stalled) stalled();
      f.abort = null;
      f.loading = null;
      if (--this.running === 0 && !this.queue.length) this.onBusy(false);
      const next = this.queue.shift();
      if (next) next();
    }
  }

  trim(last) {
    let sum = 0;
    for (const f of this.files.values()) sum += f.bytes ? f.bytes.length : 0;
    for (const f of this.files.values()) {
      if (sum <= KEEP_BYTES) break;
      if (!f.bytes || f === last) continue;
      sum -= f.bytes.length;
      f.bytes = null;
    }
  }

  dispose() {
    this.disposed = true;
    for (const f of this.files.values()) if (f.abort) f.abort.abort(new Error('disposed'));
    for (const next of this.queue.splice(0)) next();
    this.files.clear();
  }
}
