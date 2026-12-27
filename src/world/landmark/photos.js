/**
 * Photo surfaces at run time (main thread): the index of a city and the atlases of its landmarks. Rules, the chain and
 * the sources: docs/photos.md; the panel itself: kit/photo.js; the shader: material.js.
 *
 * `PhotoIndex` reads `data/<city>/photos/index.json` once, when the first model with `meta.photos` is to be built (in the
 * built site that is when the player first comes near one: the far level is in the start table) or when the help asks
 * for the credits. It never fails: without an index every panel is its model's stand-in.
 *
 * `PhotoAtlases` holds one texture a landmark, only while the player is near it:
 * - `want(key, url)` every frame for a landmark that is near and has photo panels on screen; a landmark that is not
 *   asked for any more fades back to the colours of its vertices and gives its texture back LINGER_S later;
 * - the file is fetched with low priority and decoded off the main thread (`createImageBitmap`); the upload of the
 *   decoded picture is the only work a frame does for it;
 * - when the texture is there the photograph fades in over the coarse colours in PHOTO_FADE_S, so nothing pops;
 * - a file that is missing or damaged leaves those colours: no error, no retry before a pause that grows from
 *   RETRY_S[0] to RETRY_S[1] seconds;
 * - nothing is asked for while `open` is false: the landmark system opens it once the start of the city is over
 *   (START_HOLD_S of calm after the first load, or START_MAX_S after its first second of calm), so that a landmark at the place of
 *   the start adds nothing to the first load.
 * Memory on the graphics card: width x height x 4 bytes and a third for the mip levels (`stats().bytes`), one sampler in
 * the landmark shader, no draw call.
 */
import { LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Texture } from 'three';
import { validPhotoIndex } from './photoIndex.js';

export const PHOTO_FADE_S = 0.6;
export const LINGER_S = 4;
export const RETRY_S = Object.freeze([20, 600]);
export const START_HOLD_S = 6;
/** A player who walks on at once keeps tiles streaming and may never give that calm: the wait ends this long after the first second of calm. */
export const START_MAX_S = 30;
/** A landmark keeps its atlas up to this many times the distance at which it asked for it. */
export const PHOTO_KEEP = 1.2;

export class PhotoIndex {
  /**
   * @param {() => Promise<any>} read fetches and parses the index (rejects or answers anything when there is none)
   */
  constructor(read) {
    this.read = read;
    /** @type {Promise<Object|null>|null} */
    this.loading = null;
    /** The index once read; null before and when there is none. */
    this.index = null;
    /** True once the index has been read, or it is known that there is none. */
    this.settled = false;
  }

  /** @returns {Promise<Object|null>} never rejects */
  load() {
    if (!this.loading) {
      this.loading = Promise.resolve()
        .then(() => this.read())
        .then(
          (index) => (this.index = validPhotoIndex(index) ? index : null),
          () => null,
        )
        .then((index) => {
          this.settled = true;
          return index;
        });
    }
    return this.loading;
  }

  /** The entry of a landmark (its atlas and panels), or null. @param {string} id @returns {Promise<Object|null>} */
  async entry(id) {
    await this.load();
    return this.peek(id);
  }

  /** The same from an index that has been read; null before. @param {string} id @returns {Object|null} */
  peek(id) {
    const e = this.index && this.index.landmarks[id];
    return e && typeof e === 'object' && e.panels && typeof e.panels === 'object' && typeof e.file === 'string' ? e : null;
  }

  /** Whom to thank: `{authors, licences}` of the photographs in use, or null. @returns {Promise<{authors: string[], licences: string[]}|null>} */
  async credits() {
    const index = await this.load();
    if (!index || !index.sources || typeof index.sources !== 'object') return null;
    const list = Object.values(index.sources).filter((s) => s && typeof s.author === 'string');
    if (!list.length) return null;
    const uniq = (a) => [...new Set(a.filter((x) => typeof x === 'string' && x))].sort();
    return { authors: uniq(list.map((s) => s.author)), licences: uniq(list.map((s) => s.licence)) };
  }
}

/**
 * Fetch and decode one atlas (browser only).
 * @param {string} url @param {{signal?: AbortSignal, anisotropy?: number}} [o]
 * @returns {Promise<{texture: Texture, bytes: number, release: () => void}>}
 */
export async function loadPhotoAtlas(url, o = {}) {
  const res = await fetch(url, { signal: o.signal, priority: 'low' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  // as it is in the file: the alpha is a mask, not a weight of the colours, and the colours are sRGB for the sampler
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const texture = new Texture(bitmap);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false; // (no effect on a bitmap anyway: the uv of the index count from the top)
  texture.premultiplyAlpha = false;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = Math.max(1, Math.min(8, o.anisotropy || 4));
  texture.needsUpdate = true;
  return {
    texture,
    bytes: Math.round((bitmap.width * bitmap.height * 4 * 4) / 3),
    release() {
      texture.dispose();
      if (typeof bitmap.close === 'function') bitmap.close();
    },
  };
}

/**
 * @typedef {Object} AtlasEntry
 * @property {string} key @property {string} url
 * @property {'idle'|'loading'|'ready'|'failed'} state
 * @property {Object|null} texture what `load` gave, to be put into the shader; null while there is none
 * @property {number} mix 0..1 how much of the photograph shows @property {number} bytes on the graphics card
 */

export class PhotoAtlases {
  /**
   * @param {Object} o
   * @param {(url: string, o: {signal: AbortSignal}) => Promise<{texture: Object, bytes?: number, release?: () => void}>} o.load
   * @param {() => number} [o.now] seconds
   * @param {(busy: boolean) => void} [o.onBusy] told when the first download starts and the last one ends
   */
  constructor(o) {
    this.load = o.load;
    this.now = o.now || (() => performance.now() / 1000);
    this.onBusy = o.onBusy || (() => {});
    /** @type {Map<string, any>} */
    this.entries = new Map();
    /** Nothing is fetched while this is false. */
    this.open = true;
    this.loads = 0;
    this.disposed = false;
    /** Counters for `stats()`. */
    this.loaded = 0;
    this.failed = 0;
    this.freed = 0;
  }

  /**
   * A landmark near the player shows photo panels: keep its atlas (call every frame while that is so).
   * @param {string} key one per atlas @param {string} url @returns {AtlasEntry}
   */
  want(key, url) {
    let e = this.entries.get(key);
    if (!e) {
      e = { key, url, state: 'idle', texture: null, release: null, mix: 0, bytes: 0, wanted: false, idle: 0, fails: 0, retryAt: 0, abort: null };
      this.entries.set(key, e);
    }
    e.wanted = true;
    return e;
  }

  /** The entry of a key, if any (does not ask for it). @returns {AtlasEntry|null} */
  peek(key) {
    return this.entries.get(key) || null;
  }

  /**
   * Once a frame, after the `want` calls.
   * @param {number} dt seconds @returns {boolean} true while a picture is on its way or fading
   */
  update(dt) {
    let active = false;
    for (const e of this.entries.values()) {
      if (e.wanted) {
        e.idle = 0;
        if (this.open && !this.disposed && (e.state === 'idle' || (e.state === 'failed' && this.now() >= e.retryAt))) this.start(e);
        if (e.state === 'ready' && e.mix < 1) e.mix = Math.min(1, e.mix + dt / PHOTO_FADE_S);
      } else {
        e.idle += dt;
        if (e.mix > 0) e.mix = Math.max(0, e.mix - dt / PHOTO_FADE_S);
        else if (e.idle > LINGER_S) this.free(e);
      }
      if (e.state === 'loading' || (e.wanted ? e.state === 'ready' && e.mix < 1 : e.mix > 0)) active = true;
      e.wanted = false;
    }
    return active;
  }

  start(e) {
    e.state = 'loading';
    e.abort = new AbortController();
    const { abort } = e;
    if (this.loads++ === 0) this.onBusy(true);
    let asked;
    try {
      asked = Promise.resolve(this.load(e.url, { signal: abort.signal }));
    } catch (err) {
      asked = Promise.reject(err);
    }
    asked
      .then(
        (got) => {
          if (this.disposed || e.abort !== abort || abort.signal.aborted || !got || !got.texture) {
            if (got && got.release) got.release();
            if (e.abort === abort && !this.disposed) this.fail(e);
            return;
          }
          e.abort = null;
          e.state = 'ready';
          e.texture = got.texture;
          e.release = got.release || null;
          e.bytes = got.bytes || 0;
          e.fails = 0;
          this.loaded++;
        },
        () => {
          // a missing or damaged file: the coarse colours stay, quietly
          if (e.abort === abort && !this.disposed) this.fail(e);
        },
      )
      .finally(() => {
        if (--this.loads === 0) this.onBusy(false);
      });
  }

  fail(e) {
    e.abort = null;
    e.state = 'failed';
    e.retryAt = this.now() + Math.min(RETRY_S[1], RETRY_S[0] * 2 ** e.fails++);
    this.failed++;
  }

  /** Give the texture back and forget the entry (a failed one is remembered until its pause is over). */
  free(e) {
    if (e.abort) {
      e.abort.abort();
      e.abort = null;
      if (e.state === 'loading') e.state = 'idle';
    }
    if (e.texture) {
      if (e.release) e.release();
      e.texture = e.release = null;
      e.bytes = 0;
      e.state = 'idle';
      this.freed++;
    }
    e.mix = 0;
    if (e.state === 'idle' || this.now() >= e.retryAt) this.entries.delete(e.key);
  }

  /** @returns {{atlases: number, bytes: number, loading: number, loaded: number, failed: number, freed: number}} */
  stats() {
    let atlases = 0, bytes = 0;
    for (const e of this.entries.values()) {
      if (!e.texture) continue;
      atlases++;
      bytes += e.bytes;
    }
    return { atlases, bytes, loading: this.loads, loaded: this.loaded, failed: this.failed, freed: this.freed };
  }

  dispose() {
    this.disposed = true;
    for (const e of [...this.entries.values()]) {
      if (e.abort) e.abort.abort();
      if (e.release) e.release();
      e.texture = e.release = e.abort = null;
    }
    this.entries.clear();
  }
}
