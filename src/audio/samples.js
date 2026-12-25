/**
 * Recorded sounds: the bank that loads, decodes, keeps and forgets the files of `public/data/sounds/`.
 *
 * `scripts/pack-sounds.py` cuts the recordings and writes them with an `index.json` (every file with its source and
 * licence: `docs/sounds.md`). One MP3 holds every variant of one sound, separated by silence:
 *
 * ```json
 * { "version": 1, "files": { "gull-call": { "f": "gull-call.mp3", "bytes": 61234, "sr": 32000, "ch": 1, "dur": 14.2,
 *     "gain": 3.1, "cuts": [[0.1, 1.92], [2.3, 1.1]], "loop": 1, "src": ["fsd50k-318092"] } } }
 * ```
 * `cuts` are the variants, `[start, length]` in seconds; `gain` (dB) brings the file to the level convention of the
 * library (one-shots peak about -6 dBFS, beds and loops about -13 dBFS RMS); `loop` marks cuts that repeat without a
 * seam: the file goes on periodically for a moment before and after such a cut, so the delay a decoder adds to an MP3
 * (it differs between browsers) moves the whole loop and never opens a gap.
 *
 * A file is fetched when a sound first needs it, the loudest first, two at a time, and never before the bank is
 * opened (`open`, after the first picture). Decoded sound is large (32 kHz mono: 128 kB a second), so the bank keeps
 * at most `limit` bytes of it and forgets what was not heard for the longest time; the files stay in the browser's
 * cache. Everything here is silent about its failures: a file that does not come has the state `failed`, and the
 * engine plays the synthesised sound instead.
 */

/**
 * Sampling rate the files are decoded to unless their index gives another (`sr`): that of the files, so nothing is lost
 * and a third to two thirds of the memory is saved over 48 kHz.
 */
const RATE = 32000;
/** A file that failed is asked for again after this many seconds, this many times. */
const RETRY = 30;
const TRIES = 3;
/** Not forgotten while heard within this many seconds, unless the limit is exceeded by half. */
const FRESH = 5;

/**
 * @typedef {Object} Sample a decoded file
 * @property {string} id
 * @property {AudioBuffer} buffer
 * @property {Array<[number, number]>} cuts the variants: start and length, seconds
 * @property {boolean} loop the cuts repeat without a seam
 * @property {number} gain linear gain that brings the file to the level convention
 */

export class SampleBank {
  /**
   * @param {Object} [o]
   * @param {(url: string) => Promise<ArrayBuffer>} [o.fetch] get the bytes of a URL
   * @param {(url: string) => Promise<Object>} [o.fetchJson] get an index
   * @param {(bytes: ArrayBuffer, sr: number) => Promise<AudioBuffer>} [o.decode] default: an OfflineAudioContext at the
   *   rate of the file
   * @param {number} [o.limit] bytes of decoded sound to keep (default 60 MB; up to half as much again while all of it is sounding)
   * @param {number} [o.parallel] files fetched at a time
   */
  constructor(o = {}) {
    this.limit = o.limit || 60e6;
    this.parallel = o.parallel || 2;
    this._fetch = o.fetch || fetchBytes;
    this._fetchJson = o.fetchJson || fetchJson;
    this._decode = o.decode || decoder();
    /** @type {Map<string, Object>} id -> entry */
    this.files = new Map();
    /** Indexes still on their way. */
    this.pending = 0;
    /** Nothing is fetched while false. */
    this.isOpen = false;
    this.busy = 0;
    /** Bytes of decoded sound held. */
    this.bytes = 0;
    this.time = 0;
    this.counters = { loaded: 0, failed: 0, evicted: 0 };
    this._queue = new Set();
  }

  /**
   * Add the files of an index. Several indexes may be added (the shared sounds, the speech of a city): a later one
   * replaces files of the same id.
   * @param {{files: Object<string, Object>}} index @param {string} base URL of the folder, with the closing slash
   */
  add(index, base) {
    for (const [id, f] of Object.entries((index && index.files) || {})) {
      if (!f || !f.f || !Array.isArray(f.cuts) || !f.cuts.length) continue;
      const was = this.files.get(id);
      if (was) this._forget(was);
      this.files.set(id, { id, url: base + f.f, gain: Math.pow(10, (f.gain || 0) / 20), cuts: f.cuts, loop: !!f.loop, sr: f.sr || RATE, state: 'idle', tries: 0, sample: null, size: 0, usedAt: 0, prio: 0, askedAt: -1, failedAt: 0 });
    }
    return this;
  }

  /**
   * Fetch an index and add its files; `then` gets the index. Resolves to false when it did not come (the synthesised
   * sounds go on).
   */
  async load(url, then) {
    this.pending++;
    try {
      const index = await this._fetchJson(url);
      this.add(index, url.slice(0, url.lastIndexOf('/') + 1));
      if (then) then(index);
      return true;
    } catch (err) {
      console.warn('[audio] no recordings:', url, err && err.message);
      return false;
    } finally {
      this.pending--;
    }
  }

  /** Allow fetching (after the first picture). */
  open() {
    this.isOpen = true;
    this._pump();
  }

  /** @returns {'none'|'idle'|'loading'|'ready'|'failed'} */
  state(id) {
    const f = this.files.get(id);
    return f ? f.state : 'none';
  }

  /** Number of variants of a file (0: not in any index). */
  variants(id) {
    const f = this.files.get(id);
    return f ? f.cuts.length : 0;
  }

  /**
   * Ask for a file; the louder asks first.
   * @param {string} id @param {number} [prio]
   * @returns {boolean} true when it is ready
   */
  want(id, prio = 0) {
    const f = this.files.get(id);
    if (!f) return false;
    if (f.state === 'ready') return true;
    if (f.state === 'failed' && f.tries < TRIES && this.time - f.failedAt > RETRY) f.state = 'idle';
    if (f.state === 'idle') {
      f.prio = Math.max(f.prio, prio);
      if (f.askedAt < 0) f.askedAt = this.time;
      this._queue.add(f);
      this._pump();
    }
    return false;
  }

  /** Seconds since a file was first asked for (0 when it was not). */
  waited(id) {
    const f = this.files.get(id);
    return f && f.askedAt >= 0 ? this.time - f.askedAt : 0;
  }

  /** The decoded file, or null. Marks it as used. @returns {Sample|null} */
  get(id) {
    const f = this.files.get(id);
    if (!f || !f.sample) return null;
    f.usedAt = this.time;
    return f.sample;
  }

  /** Mark a file as heard now (the engine does so for the loops that play). */
  touch(id) {
    const f = this.files.get(id);
    if (f) f.usedAt = this.time;
  }

  /** @param {number} t seconds, a clock that only runs forward */
  update(t) {
    this.time = t;
  }

  _pump() {
    while (this.isOpen && this.busy < this.parallel && this._queue.size) {
      let best = null;
      for (const f of this._queue) if (!best || f.prio > best.prio) best = f;
      this._queue.delete(best);
      this._load(best);
    }
  }

  async _load(f) {
    f.state = 'loading';
    f.tries++;
    this.busy++;
    try {
      const buffer = await this._decode(await this._fetch(f.url), f.sr);
      if (!buffer || !(buffer.length > 0)) throw new Error('empty');
      // an entry replaced or a decoder that cut the end off: no variant may reach beyond the sound
      const last = f.cuts[f.cuts.length - 1];
      if (last[0] + last[1] > buffer.duration + 0.02) throw new Error(`shorter than its index: ${buffer.duration.toFixed(2)} s`);
      f.sample = { id: f.id, buffer, cuts: f.cuts, loop: f.loop, gain: f.gain };
      f.size = buffer.length * buffer.numberOfChannels * 4;
      f.state = 'ready';
      f.usedAt = this.time;
      f.askedAt = -1;
      f.prio = 0;
      if (this.files.get(f.id) === f) this.bytes += f.size;
      this.counters.loaded++;
      this._evict(f);
    } catch (err) {
      f.state = 'failed';
      f.failedAt = this.time;
      this.counters.failed++;
      if (this.counters.failed <= 3) console.warn('[audio] recording', f.id, err && err.message);
    }
    this.busy--;
    this._pump();
  }

  /** Forget the sounds not heard for the longest time until the rest fits. */
  _evict(keep) {
    while (this.bytes > this.limit) {
      let old = null;
      for (const f of this.files.values()) if (f.sample && f !== keep && (!old || f.usedAt < old.usedAt)) old = f;
      // what sounds right now would be asked for again at once: a busy place may take half as much again
      if (!old || (this.time - old.usedAt < FRESH && this.bytes < this.limit * 1.5)) return;
      this._forget(old);
      this.counters.evicted++;
    }
  }

  _forget(f) {
    this._queue.delete(f);
    if (!f.sample) return;
    this.bytes -= f.size;
    f.sample = null;
    f.size = 0;
    f.state = 'idle';
    f.tries = 0;
  }

  /** JSON-safe numbers for the overlay and the tests. */
  stats() {
    let ready = 0;
    for (const f of this.files.values()) if (f.sample) ready++;
    return { files: this.files.size, ready, queued: this._queue.size, busy: this.busy, mb: Math.round(this.bytes / 1e5) / 10, ...this.counters };
  }
}

/** Seconds without a byte after which a request is given up: a hanging file must not keep the others waiting. */
const STALL = 20;
/** Get a file; fails when the server says no or falls silent. */
export async function fetchBytes(url, stall = STALL) {
  const stop = new AbortController();
  let timer = 0;
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stop.abort(new Error(`no answer: ${url}`)), stall * 1000);
  };
  alive();
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const parts = [];
    let n = 0;
    for (const from = r.body.getReader(); ; ) {
      const { done, value } = await from.read();
      if (done) break;
      alive();
      parts.push(value);
      n += value.length;
    }
    const out = new Uint8Array(n);
    n = 0;
    for (const q of parts) {
      out.set(q, n);
      n += q.length;
    }
    return out.buffer;
  } finally {
    clearTimeout(timer);
  }
}
async function fetchJson(url) {
  return JSON.parse(new TextDecoder().decode(await fetchBytes(url)));
}

/** decodeAudioData at the rate of the files; it needs no gesture on an OfflineAudioContext. */
function decoder() {
  const g = globalThis;
  /** One context per rate. */
  const all = new Map();
  return (bytes, sr = RATE) => {
    let ac = all.get(sr);
    if (!ac) {
      const OAC = g.OfflineAudioContext || g.webkitOfflineAudioContext;
      if (!OAC) throw new Error('no decoder');
      try {
        ac = new OAC(1, 1, sr);
      } catch {
        ac = new OAC(1, 1, 44100); // an old Safari takes no other rates
      }
      all.set(sr, ac);
    }
    // the callback form for the Safaris without the promise
    return new Promise((res, rej) => {
      const p = ac.decodeAudioData(bytes, res, rej);
      if (p && p.then) p.then(res, rej);
    });
  };
}

/* ------------------------------------------------------------------------------------- playing a cut */

/**
 * Play one cut of a sample into `to` (no gain applied): a one-shot, or a loop beginning anywhere in it.
 * @param {BaseAudioContext} ac @param {Sample} s @param {number} variant @param {AudioNode} to
 * @param {{when: number, rate?: number, loop?: boolean, at?: number, part?: [number, number]}} o `at` 0..1 where a loop
 *   begins; `part` start and length in the file, instead of the cut
 * @returns {{src: AudioBufferSourceNode, length: number}}
 */
export function playCut(ac, s, variant, to, o) {
  const [t0, len] = o.part || s.cuts[variant % s.cuts.length];
  const src = ac.createBufferSource();
  src.buffer = s.buffer;
  src.playbackRate.value = Math.max(0.05, o.rate || 1);
  src.connect(to);
  if (o.loop) {
    src.loop = true;
    src.loopStart = t0;
    src.loopEnd = t0 + len;
    src.start(o.when, t0 + (o.at || 0) * len);
  } else {
    src.start(o.when, t0, len);
  }
  return { src, length: len / Math.max(0.05, o.rate || 1) };
}
