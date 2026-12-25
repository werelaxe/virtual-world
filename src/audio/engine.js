/**
 * The audio engine (`ctx.audio`): one AudioContext, created or resumed from the first user gesture, a mixer with
 * a volume per group, a listener that follows the camera, spatial one-shots and loops with distance attenuation,
 * air absorption, stereo panning and Doppler, a voice limit, culling by hearing distance, and a convolution
 * reverb for the space the listener stands in. Sounds are recordings (kind `sample`: recordings.js, samples.js,
 * docs/sounds.md) or synthesised (library.js); a recording has the synthesised sound of its name behind it.
 *
 * Until the first gesture (or when the browser refuses audio, or there is no WebAudio at all) every call is
 * harmless: one-shots are dropped, loops wait as virtual voices and start when the context runs.
 *
 * ```js
 * const A = ctx.audio;                                   // may be undefined: the audio system is optional
 * A.playAt('tram.bell', tram.position);                  // a one-shot at a point (x, y, z world metres)
 * const h = A.loopOn('tram.rumble', tram.mesh);          // a loop on an Object3D, a {x,y,z} or a getter () => {x,y,z}
 * h.set('speed', 8);  h.setGain(0.8);  h.setRate(1.1);  h.stop();
 * A.play('step.slabs', { gain: 0.7 });                   // non-spatial, at the listener
 * A.loopOn('amb.city', null, { gain: 0.5 });             // a bed that follows the listener
 * A.define('kiosk.beep', { kind: 'buffer', group: 'ambience', level: 55, ref: 2,
 *   recipe: (sr, rng) => { const a = new Float32Array(sr * 0.2); ...; return a; } });
 * A.define('my.hum', (ac, out, o, kit) => { ...; return { stop(t) {} } });   // a live graph, shorthand
 * const m = await A.measure('tram.bell');                // offline render: { peakDb, rmsDb, duration, centroid, ... }
 * ```
 *
 * Options of `playAt` / `play` / `loopOn` (all optional):
 * `gain` (alias `volume`) linear 0..1+ on top of the sound's level · `rate` playback rate / tempo / pitch ratio ·
 * `freq` pitch in Hz for sounds with a `baseFreq` (bells) · `delay` seconds from now · `travel: true` adds the
 * time sound takes to cover the distance (d / 340 s) · `variant` index · `follow: true` non-spatial (at the
 * listener) · `maxDistance` metres · any option of the sound itself (`wet`, `speed`, `count`, `hours`,
 * `duration`, `surface`, `snow`, ...). A handle: `setGain(g)`, `setVolume(g)`, `setRate(r)`, `set(key, value)`,
 * `setPosition(p)`, `stop(fade = 0.15)`, `.playing` (audible right now), `.alive`.
 *
 * Recordings: a sound of the kind `sample` (recordings.js) plays a file of `public/data/sounds/` through a
 * `SampleBank` (samples.js) given as `opts.samples`. Its `synth` is the synthesised sound of the same name in
 * library.js: it plays when there is no bank, when the file is missing or fails, or when it is not there after
 * `PATIENCE` seconds; a loop that began as synthesis cross-fades to the recording when that comes. Callers see no
 * difference. `record(name, def)` lays a recording over a sound (or adds a sound that only exists as a recording).
 *
 * A SoundDef may stand in place of a name (`playAt(def, pos, o)`): voices.js makes one per spoken line. `o.part`
 * `[start, seconds]` plays that piece of a recording instead of one of its cuts (one turn of a talk).
 *
 * Levels: a sound's `level` is dB(A) at `ref` metres; 75 dB(A) (the kerb of Nevsky) is gain 1 (life.md §11.1).
 * A point source falls 6 dB per doubling of distance and loses its treble as `lp(20000 / (1 + d / 60))`
 * (life.md §11.4).
 */
import { GROUPS, LIBRARY, ALIASES, DISPATCH } from './library.js';
import { RECORDED } from './recordings.js';
import { playCut } from './samples.js';
import { Rng, Biquad, analyze, fillNoise, drift, seamless, len } from './dsp.js';
import { makeImpulse, REVERB } from './reverb.js';
import { renderSound } from './render.js';
import { seedFrom } from '../core/rng.js';

/**
 * @typedef {Object} SoundDef
 * @property {'buffer'|'live'|'sequence'|'sample'} kind
 * @property {string} group one of `speech`, `ambience`, `traffic`, `nature`, `steps`, `bells`
 * @property {number} level dB(A) at `ref` metres
 * @property {number} [cal] dB added to the output: a live sound whose raw output sits below the convention (beds
 *   about -13 dBFS RMS, one-shots about -6 dBFS peak) because its crest factor leaves no room
 * @property {number} [ref] reference distance, metres (default 1)
 * @property {boolean} [loop] a loop (else a one-shot)
 * @property {(sr: number, rng: Rng, opts: Object) => (Float32Array|Float32Array[])} [recipe] kind `buffer`: renders
 *   one variant in plain JavaScript (mono, or `[left, right]`), once; peak about 0.5
 * @property {number} [sr] kind `buffer`: sample rate of the rendering (default 32000)
 * @property {number} [variants] kind `buffer`: seeded variants (default 1); a random one plays unless `variant`
 * @property {Object} [opts] default options (passed to the recipe and to `create`)
 * @property {(ac: BaseAudioContext, out: AudioNode, o: Object, kit: SoundKit) => SoundInstance} [create] kind `live`
 * @property {(o: Object, rng: Rng) => Array<[number, string, number, number]>} [score] kind `sequence`: strokes
 *   `[t seconds, buffer sound name, freq Hz, gain]`
 * @property {boolean} [far] ignores the hearing-distance setting (bells, the gun, sirens, thunder)
 * @property {number} [maxDistance] never played beyond this, metres
 * @property {boolean} [street] a street sound: muffled when the listener is in a closed yard
 * @property {boolean} [doppler] loops: the pitch follows the radial speed
 * @property {number} [baseFreq] kind `buffer`: pitch of the rendering, Hz, for the `freq` option
 * @property {(inst: SoundInstance, env: Object, t: number) => void} [env] called twice a second with `ctx.env`
 * @property {string} [file] kind `sample`: id of the file in the index of the recordings; its cuts are the variants
 * @property {string[]} [files] kind `sample` with `create`: the files the factory takes from `kit.sample(id)`
 * @property {[number, number]} [jitter] kind `sample`, one-shots: random change of the rate (0.04: +-4 %) and of the
 *   level (dB, +-); default [0.03, 1.5]
 * @property {number} [wide] kind `sample`, beds: 0..1, play the mono loop twice from different places, this far left
 *   and right
 * @property {number} [late] seconds a one-shot may come late while its sound is loaded or rendered (default 0.6)
 * @property {SoundDef|null} [synth] kind `sample`: the synthesised sound that stands in for the recording
 * @property {number} [prio] weight under the voice limit (default 1): speech is not cut off by footsteps
 * @property {string} [desc]
 */

/**
 * @typedef {Object} SoundInstance what a `create` factory returns
 * @property {(t: number) => void} stop stop every source at audio time t
 * @property {(rate: number, t: number) => void} [setRate]
 * @property {(key: string, value: any, t: number) => void} [set]
 * @property {(until: number) => void} [tick] schedule events up to audio time `until` (called every frame)
 * @property {number} [duration] seconds, for one-shots
 */

/**
 * @typedef {Object} SoundKit helpers handed to `create` factories
 * @property {(colour: 'white'|'pink'|'brown', stereo?: boolean) => AudioBuffer} noise a 4 s seamless noise loop
 * @property {() => AudioBuffer} control smoothed random values in [-1, 1] changing once a second at rate 1
 * @property {(name: string, variant?: number) => AudioBuffer|null} buffer the rendering of a `buffer` sound
 * @property {(id: string) => import('./samples.js').Sample|null} sample a decoded recording
 * @property {() => number} random a seeded random number in [0, 1)
 */

const DB0 = 75;
const SPEED_OF_SOUND = 340;
/** Mix level in front of the limiter: 75 dB(A) at gain 1 sits at about -18 dBFS RMS for a bed. */
const MIX = 0.7;
const SILENT = 1e-4;
/** How much of each group goes to the reverb (times the place's wet level). */
const SEND = { speech: 0.6, ambience: 0.25, traffic: 0.5, nature: 0.6, steps: 1, bells: 0.35 };

/**
 * The groups against each other. The levels of the sounds are those of the real city (life.md §11), where a talk ten
 * metres off drowns at the kerb of an avenue; here it is the talk one came for, so the traffic steps back a little.
 */
const BALANCE = { speech: 1.12, ambience: 0.84, traffic: 0.7, nature: 1.08, steps: 1, bells: 1 };
/** What the mix gains in a place shut off from the street, dB. */
const HUSH = 7;
/** Groups that step back further while somebody speaks close by (`duck`). */
const DUCKED = ['ambience', 'traffic'];

/** Gain of a level in dB(A) (life.md §11.1: 75 dB is 1.0). */
export function dbToGain(db) {
  return Math.pow(10, (db - DB0) / 20);
}

/** Cut-off of the air absorption for a distance (life.md §11.4). */
export function airCutoff(d) {
  return Math.max(500, Math.min(20000, 20000 / (1 + d / 60)));
}

/** Seconds a one-shot may come late while its buffer is rendered elsewhere. */
const LATE = 0.6;
/** Seconds to wait for a recording before the synthesised sound stands in for it. */
const PATIENCE = 8;
/** Cross-fade from the stand-in to the recording, seconds. */
const SWAP = 1.2;
const JITTER = [0.03, 1.5];
/** What a recording takes over from the synthesised sound of its name. */
const INHERIT = ['group', 'level', 'ref', 'loop', 'far', 'maxDistance', 'street', 'doppler', 'env', 'opts', 'baseFreq'];
/** Rendered buffer data shared by every engine (and every context: AudioBuffers are context-free). */
const DATA = new Map();

/**
 * Render (or fetch) the data of a buffer sound.
 * @param {string} name @param {SoundDef} def @param {number} variant
 * @returns {{channels: Float32Array[], sr: number}}
 */
export function renderData(name, def, variant = 0) {
  const key = `${name}#${variant}`;
  let d = DATA.get(key);
  if (!d) {
    d = renderSound(name, def, variant);
    DATA.set(key, d);
  }
  return d;
}

function finite(v, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Transfer curve of the last stage: straight up to 0.8, then bending to 0.98 (inputs beyond 1 stay there). */
export function softClip(n = 2049) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (2 * i) / (n - 1) - 1;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.8 ? a : 0.8 + 0.18 * Math.sin((Math.PI / 2) * ((a - 0.8) / 0.2)));
  }
  return c;
}

/** What a voice counts for when there are too many. */
const weight = (h) => h.audibility * (h.def.prio || 1);

/** No-op handle returned when nothing can play. */
const DEAD = Object.freeze({
  name: '',
  alive: false,
  playing: false,
  setGain() {},
  setVolume() {},
  setRate() {},
  set() {},
  setPosition() {},
  stop() {},
});

/** A sound playing (or waiting to play) somewhere. Created by the engine; see the header for the API. */
export class SoundHandle {
  constructor(engine, name, def, o, target, loop) {
    this._e = engine;
    /** Library name of the sound (after aliases). */
    this.name = name;
    this.def = def;
    this.o = o;
    this.loop = loop;
    this.gain = finite(o.gain, finite(o.volume, 1));
    this.rate = finite(o.rate, 1);
    this.params = new Map();
    this.target = target;
    this.spatial = !!target && !o.follow;
    this.pos = { x: 0, y: 0, z: 0 };
    this.alive = true;
    /** Realised voice (nodes) or null while virtual. */
    this.voice = null;
    this.dist = 0;
    this.audibility = 0;
    this._prevDist = -1;
    this._vr = 0;
    this.doppler = 1;
    this.variant = o.variant;
  }
  /** True while the sound is audible (realised). */
  get playing() {
    return !!this.voice;
  }
  setGain(g) {
    this.gain = Math.max(0, finite(g, this.gain));
    if (this.voice) this._e._applyGain(this, 0.08);
  }
  setVolume(g) {
    this.setGain(g);
  }
  setRate(r) {
    this.rate = Math.max(0.01, finite(r, this.rate));
    if (this.voice) this._e._applyRate(this);
  }
  set(key, value) {
    this.params.set(key, value);
    const v = this.voice;
    if (v && v.inst && typeof v.inst.set === 'function') {
      try {
        v.inst.set(key, value, this._e.ac.currentTime);
      } catch {
        /* a sound without that parameter */
      }
    }
  }
  setPosition(p) {
    this.target = p;
    this.spatial = !!p && !this.o.follow;
  }
  stop(fade = 0.15) {
    this._e._stop(this, fade);
  }
}

export class AudioEngine {
  /**
   * @param {Object} [opts]
   * @param {Function|null} [opts.AudioContext] constructor to use (tests pass a fake; null: no audio)
   * @param {Function|null} [opts.OfflineAudioContext] constructor for `measure`
   * @param {(name: string, variant: number) => Promise<{channels: Float32Array[], sr: number}>} [opts.render] renders a
   *   buffer sound of the library elsewhere (a worker). A sound that is not there yet does not stall the frame: a loop
   *   begins when it has come, a one-shot is played up to `LATE` seconds late or not at all
   * @param {import('./samples.js').SampleBank} [opts.samples] the recordings (absent: everything is synthesised)
   */
  constructor(opts = {}) {
    const g = globalThis;
    this.AC = opts.AudioContext !== undefined ? opts.AudioContext : g.AudioContext || g.webkitAudioContext || null;
    this._render = opts.render || null;
    /** `name#variant` being rendered, and those the renderer could not do (rendered here). */
    this._asked = new Set();
    this._local = new Set();
    /** One-shots waiting for their buffers: [handle, audio time wanted]. */
    this._late = [];
    /** @type {import('./samples.js').SampleBank|null} */
    this.samples = opts.samples || null;
    /** Voices of loops that gave way to their recording and are fading out. */
    this._ghosts = [];
    /** Name -> the variants of a recording heard last (half of them, see `_pick`). */
    this._heard = new Map();
    this._bankAt = -1;
    this.OAC = opts.OfflineAudioContext !== undefined ? opts.OfflineAudioContext : g.OfflineAudioContext || g.webkitOfflineAudioContext || null;
    /** @type {AudioContext|null} */
    this.ac = null;
    /** Why the context could not be created, if it could not. */
    this.error = this.AC ? null : 'no WebAudio';
    /** Settings in effect (the audio system writes them with `configure`). */
    this.config = { enabled: true, master: 0.8, groups: Object.fromEntries(GROUPS.map((k) => [k, 1])), distance: 150, voices: 24, reverb: true };
    /** Listener pose, world space: position and unit right / forward vectors. */
    this.listener = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fy: 0, fz: -1 };
    /** Latest environment (`ctx.env`) for sounds with an `env` hook. */
    this.env = null;
    /** The space the listener is in (set by the ambience): reverb preset, wet level, muffling of the street. */
    this.place = { reverb: 'open', wet: 0, muffle: 0, snow: false };
    /** Gain of the traffic and the beds while somebody speaks close by (1: nobody). */
    this.ducking = 1;
    /** @type {Map<string, SoundDef>} */
    this.library = new Map();
    /** @type {Map<string, [string, Object]>} */
    this.aliases = new Map();
    this.dispatch = new Map();
    /** @type {Set<SoundHandle>} */
    this.loops = new Set();
    /** @type {Set<SoundHandle>} realised voices (loops and one-shots) */
    this.active = new Set();
    this.rng = new Rng(seedFrom('audio-engine'));
    this.counters = { played: 0, dropped: 0, culled: 0, stolen: 0, errors: 0 };
    this._abuf = new Map();
    this._noise = new Map();
    this._ir = new Map();
    this._reselectAt = 0;
    this._envAt = 0;
    this._verb = null;
    this._warm = [];
    this.disposed = false;
    this.kit = {
      noise: (c, st) => this._noiseBuffer(this.ac, c, st),
      control: () => this._controlBuffer(this.ac),
      buffer: (name, v = 0) => this._buffer(this.ac, name, v),
      sample: (id) => (this.samples ? this.samples.get(id) : null),
      random: () => this.rng.next(),
    };
    for (const [name, def] of Object.entries(LIBRARY)) this.define(name, def);
    if (this.samples) for (const [name, rec] of Object.entries(RECORDED)) if (!this.library.has(name)) this.record(name, rec);
    for (const [name, [target, o]] of Object.entries(ALIASES)) if (!this.library.has(name)) this.alias(name, target, o);
    for (const [name, d] of Object.entries(DISPATCH)) this.dispatch.set(name, d);
  }

  /* ------------------------------------------------------------------------------------ library */

  /**
   * Add or replace a sound. `def` is a SoundDef, or a bare live factory `(ac, out, o, kit) => instance`
   * (then: group `ambience`, level 60 dB at 1 m, one-shot unless `extra.loop`).
   * @param {string} name
   * @param {SoundDef|Function} def
   * @param {Partial<SoundDef>} [extra] fields merged over a bare factory's defaults
   */
  define(name, def, extra) {
    if (typeof def === 'function') def = { kind: 'live', group: 'ambience', level: 60, ref: 1, ...extra, create: def };
    if (!def || typeof def !== 'object') throw new Error(`audio.define(${name}): bad definition`);
    if (!def.kind) def = { ...def, kind: def.recipe ? 'buffer' : def.score ? 'sequence' : 'live' };
    // a sound another system brings gets the recording of its name as well, if there is one
    if (this.samples && def.kind !== 'sample' && Object.hasOwn(RECORDED, name)) return this.record(name, RECORDED[name], def);
    if (!GROUPS.includes(def.group)) def = { ...def, group: 'ambience' };
    if (typeof def.level !== 'number') def = { ...def, level: 60 };
    this.library.set(name, def);
    for (const k of [...DATA.keys()]) if (k.startsWith(`${name}#`)) DATA.delete(k);
    for (const k of [...this._abuf.keys()]) if (k.startsWith(`${name}#`)) this._abuf.delete(k);
    return this;
  }

  /**
   * Lay a recording over a sound: the sound of that name in the library stays behind it as `synth`, and what the
   * recording does not say itself (group, level, reference distance, loop, ...) is taken from it.
   * @param {string} name @param {Partial<SoundDef>} rec with `file`, or `files` and `create`
   * @param {SoundDef|null} [synth] the synthesised sound, if it is not the one the library has under that name
   */
  record(name, rec, synth) {
    const was = this.library.get(name);
    if (synth === undefined) synth = was && was.kind === 'sample' ? was.synth : was || null;
    const def = { kind: 'sample', synth };
    if (synth) for (const k of INHERIT) if (synth[k] !== undefined) def[k] = synth[k];
    return this.define(name, Object.assign(def, rec, { kind: 'sample', synth }));
  }

  /** Another name for a sound, with options merged under the caller's. */
  alias(name, target, opts) {
    this.aliases.set(name, [target, opts || null]);
    return this;
  }

  /** True when the name (or an alias of it) can be played. */
  has(name) {
    const def = this.library.get(name);
    // a sound that is only a recording needs its file (or an index still on its way)
    if (def && def.kind === 'sample' && !def.synth) return !!this.samples && (this.samples.pending > 0 || (def.files || [def.file]).every((id) => !/none|failed/.test(this.samples.state(id))));
    return !!def || this.aliases.has(name) || this.dispatch.has(name);
  }

  /** Names of all sounds of the library (without aliases). */
  names() {
    return [...this.library.keys()];
  }

  /**
   * Resolve aliases and dispatchers.
   * @returns {{name: string, def: SoundDef, o: Object}|null}
   */
  resolve(name, o = {}) {
    if (name && typeof name === 'object') return { name: name.name || 'custom', def: name, o };
    let level;
    for (let hop = 0; hop < 4; hop++) {
      const d = this.dispatch.get(name);
      if (d) {
        if (d.level !== undefined) level = d.level;
        name = d.pick(o);
        continue;
      }
      const a = this.aliases.get(name);
      if (a) {
        name = a[0];
        if (a[1]) o = { ...a[1], ...o };
        continue;
      }
      break;
    }
    let def = this.library.get(name);
    if (!def) return null;
    if (level !== undefined) def = { ...def, level };
    return { name, def, o };
  }

  /* -------------------------------------------------------------------------------------- context */

  /** `locked` (no gesture yet), `running`, `suspended`, `unavailable`, `closed`. */
  get state() {
    if (!this.ac) return this.AC && !this._failed ? 'locked' : 'unavailable';
    return this.ac.state === 'interrupted' ? 'suspended' : this.ac.state;
  }

  /** True when sound comes out. */
  get running() {
    return !!this.ac && this.ac.state === 'running' && this.config.enabled;
  }

  /**
   * Create or resume the AudioContext. Call it from inside a user gesture (click, key, touch). Never throws.
   * @returns {boolean} true when a context exists (it may still be starting)
   */
  unlock() {
    if (this.disposed || !this.AC || this._failed) return false;
    try {
      if (!this.ac) {
        this.ac = new this.AC({ latencyHint: 'interactive' });
        this._build();
      }
      if (this.ac.state !== 'running' && this.ac.state !== 'closed' && this.config.enabled) {
        const p = this.ac.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return true;
    } catch (err) {
      this._failed = true;
      this.error = String((err && err.message) || err);
      this.ac = null;
      return false;
    }
  }

  /** Pause all sound (the page is hidden). */
  suspend() {
    if (!this.ac || this.ac.state !== 'running') return;
    try {
      const p = this.ac.suspend();
      if (p && p.catch) p.catch(() => {});
    } catch {
      /* ignore */
    }
  }

  /** Resume after `suspend` (no gesture needed once one has happened). */
  resume() {
    if (!this.ac || this.ac.state === 'closed' || !this.config.enabled) return;
    try {
      const p = this.ac.resume();
      if (p && p.catch) p.catch(() => {});
    } catch {
      /* ignore */
    }
  }

  /**
   * Apply settings: `{ enabled, master, groups: {ambience, ...}, distance, voices, reverb }` (any subset).
   * @param {Object} c
   */
  configure(c) {
    const cfg = this.config;
    if (c.enabled !== undefined) cfg.enabled = !!c.enabled;
    if (c.master !== undefined) cfg.master = Math.max(0, finite(c.master, cfg.master));
    if (c.distance !== undefined) cfg.distance = Math.max(10, finite(c.distance, cfg.distance));
    if (c.voices !== undefined) cfg.voices = Math.max(1, Math.round(finite(c.voices, cfg.voices)));
    if (c.reverb !== undefined) cfg.reverb = !!c.reverb;
    if (c.groups) for (const k of GROUPS) if (c.groups[k] !== undefined) cfg.groups[k] = Math.max(0, finite(c.groups[k], cfg.groups[k]));
    if (this.ac && this._bus) {
      const t = this.ac.currentTime;
      this._ramp(this._master.gain, cfg.enabled ? cfg.master : 0, t, 0.05);
      for (const k of GROUPS) this._ramp(this._bus[k].gain.gain, this._groupGain(k), t, 0.05);
      this._applyPlace(0.1);
      if (!cfg.enabled) this.suspend();
      else if (this.ac.state === 'suspended' && this._wanted) this.resume();
    }
    this._reselectAt = 0;
    return this;
  }

  /** Build the mixer on a fresh context. */
  _build() {
    const ac = this.ac;
    this._wanted = true;
    this._pre = ac.createGain();
    this._pre.gain.value = MIX;
    // glue first: slow and gentle, a bus that passes presses the rest down a little and nothing pumps
    // (browsers add a make-up gain by themselves, here about 6 dB: the city comes out at -17 to -21 LUFS)
    const glue = ac.createDynamicsCompressor();
    glue.threshold.value = -20;
    glue.knee.value = 12;
    glue.ratio.value = 2.5;
    glue.attack.value = 0.02;
    glue.release.value = 0.4;
    // then the limiter, for bells, horns and the gun
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -7;
    lim.knee.value = 4;
    lim.ratio.value = 16;
    lim.attack.value = 0.002;
    lim.release.value = 0.2;
    this._master = ac.createGain();
    this._master.gain.value = this.config.enabled ? this.config.master : 0;
    this._pre.connect(glue);
    glue.connect(lim);
    lim.connect(this._master);
    // what is quicker than the limiter is rounded off: nothing ever clips
    if (typeof ac.createWaveShaper === 'function') {
      this._out = ac.createWaveShaper();
      this._out.curve = softClip();
      this._master.connect(this._out);
    } else this._out = this._master;
    this._out.connect(ac.destination);
    // reverb: two convolvers, cross-faded when the place changes
    const verbIn = ac.createGain();
    const mk = () => {
      const c = ac.createConvolver();
      const g = ac.createGain();
      g.gain.value = 0;
      verbIn.connect(c);
      c.connect(g);
      g.connect(this._pre);
      return { conv: c, gain: g, preset: null };
    };
    this._verb = { input: verbIn, slots: [mk(), mk()], active: 0, busyUntil: 0, want: null };
    this._bus = {};
    for (const k of GROUPS) {
      const gain = ac.createGain();
      gain.gain.value = this._groupGain(k);
      gain.connect(this._pre);
      const send = ac.createGain();
      send.gain.value = 0;
      gain.connect(send);
      send.connect(verbIn);
      const street = ac.createGain();
      const slp = ac.createBiquadFilter();
      slp.type = 'lowpass';
      slp.frequency.value = 20000;
      street.connect(slp);
      slp.connect(gain);
      this._bus[k] = { gain, send, street, streetLp: slp };
    }
    this._applyPlace(0.01);
  }

  _groupGain(k) {
    return this.config.groups[k] * BALANCE[k] * (DUCKED.includes(k) ? this.ducking : 1);
  }

  /**
   * Let the traffic and the beds step back for speech (or come again): a slow change of a few dB, as the ear itself
   * does when one listens to somebody.
   * @param {number} db 0..6
   */
  duck(db) {
    const g = Math.pow(10, -Math.max(0, Math.min(6, db)) / 20);
    if (Math.abs(g - this.ducking) < 0.02) return;
    const down = g < this.ducking;
    this.ducking = g;
    if (!this._bus) return;
    for (const k of DUCKED) this._ramp(this._bus[k].gain.gain, this._groupGain(k), this.ac.currentTime, down ? 0.25 : 0.8);
  }

  /** How loud the sounds of a group come out in the mix, relative to their levels. */
  balance(group) {
    return BALANCE[group] || 1;
  }

  _ramp(param, v, t, tau) {
    try {
      param.setTargetAtTime(v, t, tau);
    } catch {
      param.value = v;
    }
  }

  /* ---------------------------------------------------------------------------------------- space */

  /**
   * Set the acoustic space of the listener (cross-fades, never clicks).
   * @param {{reverb?: string, wet?: number, muffle?: number, snow?: boolean}} p `reverb` a preset of reverb.js,
   *   `wet` 0..1 (default the preset's), `muffle` 0..1 how closed off the street is (a yard: 1)
   */
  setPlace(p) {
    const pl = this.place;
    if (p.reverb && REVERB[p.reverb]) pl.reverb = p.reverb;
    pl.wet = p.wet !== undefined ? Math.max(0, Math.min(1, p.wet)) : REVERB[pl.reverb].wet;
    if (p.muffle !== undefined) pl.muffle = Math.max(0, Math.min(1, p.muffle));
    if (p.snow !== undefined) pl.snow = !!p.snow;
    this._applyPlace(0.4);
  }

  _applyPlace(tau) {
    if (!this.ac || !this._bus) return;
    const t = this.ac.currentTime;
    const pl = this.place;
    const wet = this.config.reverb ? pl.wet : 0;
    for (const k of GROUPS) {
      const b = this._bus[k];
      this._ramp(b.send.gain, wet * SEND[k], t, tau);
      // a yard: the street beyond the block -20 to -25 dB and lp(400) (life.md §11.4)
      this._ramp(b.streetLp.frequency, 20000 * Math.pow(400 / 20000, pl.muffle), t, tau);
      this._ramp(b.street.gain, Math.pow(10, (-22 * pl.muffle) / 20), t, tau);
    }
    // and the ear gets used to the quiet: within some seconds the small sounds of the yard come forward
    this._ramp(this._pre.gain, MIX * Math.pow(10, (HUSH * pl.muffle) / 20), t, pl.muffle > 0.5 ? 2.5 : tau);
    if (wet > 0.001) this._wantReverb(pl.reverb, pl.snow);
  }

  _wantReverb(preset, snow) {
    const v = this._verb;
    const key = `${preset}${snow ? '+snow' : ''}`;
    if (v.slots[v.active].preset === key) {
      v.want = null;
      return;
    }
    v.want = key;
    this._switchReverb();
  }

  _switchReverb() {
    const v = this._verb;
    if (!v || !v.want || !this.ac) return;
    const t = this.ac.currentTime;
    if (t < v.busyUntil) return; // finish the running cross-fade first (update() retries)
    const key = v.want;
    v.want = null;
    let ir = this._ir.get(key);
    const sr = this.ac.sampleRate;
    if (!ir) {
      const [preset, snow] = key.split('+');
      const data = makeImpulse(sr, preset, { snow: !!snow });
      ir = this.ac.createBuffer(2, data[0].length, sr);
      ir.copyToChannel(data[0], 0);
      ir.copyToChannel(data[1], 1);
      this._ir.set(key, ir);
    }
    const from = v.slots[v.active];
    const to = v.slots[1 - v.active];
    try {
      if (to.conv.buffer !== ir) to.conv.buffer = ir;
    } catch {
      return;
    }
    to.preset = key;
    this._ramp(from.gain.gain, 0, t, 0.25);
    this._ramp(to.gain.gain, 1, t, 0.25);
    v.active = 1 - v.active;
    v.busyUntil = t + 1.5;
  }

  /* ------------------------------------------------------------------------------------- playing */

  /**
   * Play a one-shot at a world position.
   * @param {string} name
   * @param {{x: number, y: number, z: number}|import('three').Object3D|(() => {x: number, y: number, z: number})|null} pos
   *   null plays it at the listener
   * @param {Object} [o] see the header
   * @returns {SoundHandle|typeof DEAD}
   */
  playAt(name, pos, o = {}) {
    if (!this.running) return DEAD;
    try {
      const r = this.resolve(name, o || {});
      if (!r) {
        this.counters.dropped++;
        return DEAD;
      }
      const target = pos && typeof pos === 'object' && !pos.isObject3D ? { x: pos.x, y: pos.y, z: pos.z } : pos || null;
      const h = new SoundHandle(this, r.name, r.def, r.o, target, false);
      this._locate(h);
      h.audibility = this._audibility(h);
      if (h.audibility <= SILENT) {
        this.counters.culled++;
        return DEAD;
      }
      if (h.spatial && !this._makeRoom(h)) {
        this.counters.dropped++;
        return DEAD;
      }
      let delay = Math.max(0, finite(h.o.delay, 0));
      if (h.o.travel && h.spatial) delay += h.dist / SPEED_OF_SOUND;
      const when = h.o.when !== undefined ? Math.max(this.ac.currentTime, h.o.when) : this.ac.currentTime + delay;
      if (!this._ready(h)) {
        this._late.push([h, when]);
        return h;
      }
      this._realize(h, when, 0);
      this.counters.played++;
      return h.voice ? h : DEAD;
    } catch (err) {
      this._error(err);
      return DEAD;
    }
  }

  /** Play a one-shot at the listener (non-spatial). */
  play(name, o = {}) {
    return this.playAt(name, null, o);
  }

  /**
   * Start a loop on an object. The handle exists at once, also before the first gesture: the loop becomes
   * audible when the context runs and it is among the loudest `voices` within hearing distance.
   * @param {string} name
   * @param {import('three').Object3D|{x: number, y: number, z: number}|(() => {x: number, y: number, z: number})|null} target
   *   null (or `follow: true`): a bed at the listener
   * @param {Object} [o]
   * @returns {SoundHandle|typeof DEAD}
   */
  loopOn(name, target, o = {}) {
    if (this.disposed) return DEAD;
    try {
      const r = this.resolve(name, o || {});
      if (!r) {
        this.counters.dropped++;
        return DEAD;
      }
      const h = new SoundHandle(this, r.name, r.def, r.o, target || null, true);
      this.loops.add(h);
      this._reselectAt = 0;
      return h;
    } catch (err) {
      this._error(err);
      return DEAD;
    }
  }

  /** Stop everything (loops end; their handles die). */
  stopAll(fade = 0.2) {
    for (const h of [...this.loops]) h.stop(fade);
    for (const h of [...this.active]) h.stop(fade);
  }

  /* -------------------------------------------------------------------------------------- update */

  /**
   * Once per frame: follow the listener, update the voices, choose which loops are audible.
   * @param {number} dt seconds
   * @param {import('three').Camera} [camera]
   * @param {Object} [env] ctx.env
   */
  update(dt, camera, env) {
    if (camera) this._listen(camera);
    if (env) this.env = env;
    if (!this.ac || this.ac.state !== 'running') return;
    const t = this.ac.currentTime;
    try {
      this._switchReverb();
      if (this.samples) this.samples.update(t);
      if (this._ghosts.length) this._sweep(t);
      if (t >= this._reselectAt) {
        this._reselect();
        this._reselectAt = t + 0.25;
      }
      const doEnv = this.env && t >= this._envAt;
      if (doEnv) this._envAt = t + 0.5;
      for (const h of this.active) {
        const v = h.voice;
        if (!v) {
          this.active.delete(h);
          continue;
        }
        if (t >= v.killAt) {
          this._release(h);
          continue;
        }
        if (h.spatial) this._spatial(h, dt, t);
        if (v.inst && typeof v.inst.tick === 'function') v.inst.tick(t + 0.3);
        const envOf = v.synth ? h.def.synth.env : h.def.env;
        if (doEnv && envOf && v.inst) {
          try {
            envOf(v.inst, this.env, t);
          } catch {
            /* ignore */
          }
        }
      }
      if (this._late.length) this._playLate();
      this._warmOne();
    } catch (err) {
      this._error(err);
    }
  }

  /** Listener pose from the camera's world matrix. */
  _listen(camera) {
    const e = camera.matrixWorld && camera.matrixWorld.elements;
    const L = this.listener;
    if (!e) return;
    L.x = e[12];
    L.y = e[13];
    L.z = e[14];
    L.rx = e[0];
    L.ry = e[1];
    L.rz = e[2];
    L.fx = -e[8];
    L.fy = -e[9];
    L.fz = -e[10];
  }

  _locate(h) {
    const t = h.target;
    const p = h.pos;
    if (!h.spatial || !t) {
      h.dist = 0;
      return true;
    }
    let q = t;
    if (typeof t === 'function') q = t();
    else if (t.isObject3D) {
      const e = t.matrixWorld.elements;
      p.x = e[12];
      p.y = e[13];
      p.z = e[14];
      q = null;
    }
    if (q) {
      if (!Number.isFinite(q.x) || !Number.isFinite(q.z)) {
        h.dist = Infinity;
        return false;
      }
      p.x = q.x;
      p.y = finite(q.y, this.listener.y);
      p.z = q.z;
    }
    const L = this.listener;
    h.dist = Math.hypot(p.x - L.x, p.y - L.y, p.z - L.z);
    return true;
  }

  /** Linear gain the sound would have at the listener (0 when out of range). */
  _audibility(h) {
    const def = h.def;
    if (!this.config.groups[def.group]) return 0;
    let a = dbToGain(def.level + (def.cal || 0)) * h.gain;
    if (h.spatial) {
      const d = h.dist;
      const max = h.o.maxDistance ?? def.maxDistance ?? Infinity;
      if (d > max) return 0;
      if (!def.far && d > Math.min(max, this.config.distance)) return 0;
      const ref = def.ref || 1;
      a *= ref / Math.max(ref, d);
    }
    return a;
  }

  /** Make room for a spatial one-shot under the voice limit. */
  _makeRoom(h) {
    let n = 0;
    let quiet = null;
    for (const x of this.active) {
      if (!x.spatial || !x.voice || x.voice.dying) continue;
      n++;
      if (!quiet || weight(x) < weight(quiet)) quiet = x;
    }
    if (n < this.config.voices) return true;
    if (quiet && weight(quiet) < weight(h) * 0.7) {
      this.counters.stolen++;
      if (quiet.loop) this._virtualize(quiet, 0.05);
      else this._stop(quiet, 0.05);
      return true;
    }
    return false;
  }

  /** Choose the loops to realise: beds always, spatial loops the loudest `voices` minus the one-shots. */
  _reselect() {
    const spatial = [];
    let oneShots = 0;
    for (const x of this.active) if (x.spatial && !x.loop && x.voice && !x.voice.dying) oneShots++;
    for (const h of this.loops) {
      if (!h.alive) {
        this.loops.delete(h);
        continue;
      }
      this._locate(h);
      h.audibility = this._audibility(h);
      if (h.def.kind === 'sample' && h.voice && !h.voice.dying && this.samples) {
        if (!h.voice.synth) this._touch(h.def);
        else if (h.audibility > SILENT && this._recording(h.def, h.audibility) === 'ready') this._swap(h);
      }
      if (!h.spatial) {
        if (!h.voice && h.audibility > SILENT * 2) this._realize(h, this.ac.currentTime, 0.3);
        else if (h.voice && !h.voice.dying && h.audibility <= SILENT) this._virtualize(h, 0.3);
        continue;
      }
      spatial.push(h);
    }
    spatial.sort((a, b) => weight(b) - weight(a));
    const slots = Math.max(0, this.config.voices - oneShots);
    for (let i = 0; i < spatial.length; i++) {
      const h = spatial[i];
      const keep = i < slots && h.audibility > SILENT;
      if (keep && !h.voice) this._realize(h, this.ac.currentTime, 0.2);
      else if (!keep && h.voice && !h.voice.dying) this._virtualize(h, 0.2);
    }
  }

  /** Per-frame spatial update of a realised voice. */
  _spatial(h, dt, t) {
    const v = h.voice;
    if (!this._locate(h)) return;
    const L = this.listener;
    const d = h.dist;
    // Doppler from the change of distance (teleports and first frames ignored)
    if (h.def.doppler && h._prevDist >= 0 && dt > 0 && Math.abs(d - h._prevDist) < 30) {
      const vr = (d - h._prevDist) / dt;
      h._vr += (vr - h._vr) * Math.min(1, dt * 6);
      const dop = Math.max(0.8, Math.min(1.25, SPEED_OF_SOUND / (SPEED_OF_SOUND + h._vr)));
      if (Math.abs(dop - h.doppler) > 0.004) {
        h.doppler = dop;
        this._applyRate(h);
      }
    }
    h._prevDist = d;
    if (v.dying) return;
    h.audibility = this._audibility(h);
    this._applyGain(h, 0.05);
    if (v.lp) {
      const f = airCutoff(d);
      if (Math.abs(f - v.lpF) > v.lpF * 0.03) {
        v.lpF = f;
        this._ramp(v.lp.frequency, f, t, 0.05);
      }
    }
    if (v.pan) {
      const dx = h.pos.x - L.x;
      const dy = h.pos.y - L.y;
      const dz = h.pos.z - L.z;
      const inv = 1 / Math.max(1, d);
      const pan = Math.max(-1, Math.min(1, (dx * L.rx + dy * L.ry + dz * L.rz) * inv * 0.85));
      if (Math.abs(pan - v.panV) > 0.02) {
        v.panV = pan;
        this._ramp(v.pan.pan, pan, t, 0.05);
      }
    }
  }

  _targetGain(h) {
    let g = h.audibility;
    if (h.spatial) {
      // a sound behind the listener is a little quieter (the head shadows it)
      const L = this.listener;
      const dz = (h.pos.x - L.x) * L.fx + (h.pos.y - L.y) * L.fy + (h.pos.z - L.z) * L.fz;
      if (dz < 0 && h.dist > 1) g *= 1 + 0.2 * (dz / h.dist);
    }
    return g;
  }

  _applyGain(h, tau) {
    const v = h.voice;
    if (!v || v.dying) return;
    if (!h.spatial) h.audibility = this._audibility(h);
    const g = this._targetGain(h);
    if (Math.abs(g - v.g) > Math.max(1e-5, v.g * 0.02)) {
      v.g = g;
      this._ramp(v.gain.gain, g, this.ac.currentTime, tau);
    }
  }

  _applyRate(h) {
    const v = h.voice;
    if (!v || !v.inst || typeof v.inst.setRate !== 'function') return;
    try {
      v.inst.setRate(h.rate * h.doppler, this.ac.currentTime);
    } catch {
      /* ignore */
    }
  }

  /**
   * Create the nodes of a voice and start it.
   * @param {SoundHandle} h @param {number} when audio time @param {number} fadeIn seconds (0: at once)
   */
  _realize(h, when, fadeIn) {
    if (h.loop && !this._ready(h)) return; // the next choice of loops asks again
    const ac = this.ac;
    const def = h.def;
    const gainNode = ac.createGain();
    gainNode.gain.value = 0;
    let node = gainNode;
    const v = { gain: gainNode, lp: null, pan: null, inst: null, synth: false, g: 0, lpF: 20000, panV: 0, killAt: Infinity, dying: false };
    if (h.spatial) {
      v.lp = ac.createBiquadFilter();
      v.lp.type = 'lowpass';
      v.lpF = airCutoff(h.dist);
      v.lp.frequency.value = v.lpF;
      node.connect(v.lp);
      node = v.lp;
      if (typeof ac.createStereoPanner === 'function') {
        v.pan = ac.createStereoPanner();
        node.connect(v.pan);
        node = v.pan;
      }
    }
    const bus = this._bus[def.group];
    node.connect(def.street ? bus.street : bus.gain);
    v.out = node;
    try {
      const o = h.params.size ? { ...h.o, ...Object.fromEntries(h.params) } : h.o;
      v.synth = def.kind === 'sample' && this._recording(def, h.audibility) !== 'ready';
      v.inst = this._instantiate(ac, h.name, def, { ...o, rate: h.rate * h.doppler, variant: h.variant }, gainNode, when);
    } catch (err) {
      try {
        node.disconnect();
        gainNode.disconnect();
      } catch {
        /* ignore */
      }
      this._error(err);
      if (h.loop) h.alive = false;
      return;
    }
    h.voice = v;
    this.active.add(h);
    if (h.spatial && h.pos) {
      const L = this.listener;
      const inv = 1 / Math.max(1, h.dist);
      v.panV = Math.max(-1, Math.min(1, ((h.pos.x - L.x) * L.rx + (h.pos.y - L.y) * L.ry + (h.pos.z - L.z) * L.rz) * inv * 0.85));
      if (v.pan) v.pan.pan.value = v.panV;
    }
    v.g = this._targetGain(h);
    if (fadeIn > 0) {
      gainNode.gain.setValueAtTime(0, when);
      this._ramp(gainNode.gain, v.g, when, fadeIn / 3);
    } else {
      gainNode.gain.value = v.g;
    }
    if (!h.loop) {
      const dur = finite(v.inst && v.inst.duration, 2);
      v.killAt = when + dur + 0.1;
    }
  }

  /**
   * Build a sound into `out` (a node of `ac`, which may be an OfflineAudioContext).
   * @returns {SoundInstance}
   */
  _instantiate(ac, name, def, o, out, when) {
    o = def.opts ? { ...def.opts, ...o } : o;
    if (def.kind === 'live') return def.create(ac, out, { ...o, when }, this._kitFor(ac));
    if (def.kind === 'sequence') return this._sequence(ac, def, o, out, when);
    if (def.kind === 'sample') return this._sample(ac, name, def, o, out, when);
    // buffer
    const nv = def.variants || 1;
    const variant = this._variant(name, def, Number.isInteger(o.variant) ? ((o.variant % nv) + nv) % nv : Math.floor(this.rng.next() * nv));
    const buf = this._buffer(ac, name, variant);
    if (!buf) throw new Error(`sound "${name}" has no buffer`);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = !!def.loop;
    const pitch = o.freq && def.baseFreq ? o.freq / def.baseFreq : 1;
    const rate = Math.max(0.05, finite(o.rate, 1)) * pitch;
    src.playbackRate.value = rate;
    src.connect(out);
    src.start(when, def.loop ? this.rng.next() * buf.duration * 0.9 : 0);
    const ramp = (p, v, t) => this._ramp(p, v, t, 0.1);
    return {
      duration: buf.duration / rate,
      stop(t) {
        try {
          src.stop(t);
        } catch {
          /* already stopped */
        }
      },
      setRate(r, t) {
        ramp(src.playbackRate, Math.max(0.05, r) * pitch, t);
      },
    };
  }

  /** One of `n` variants, none of those heard last (half of them): a gull is not the gull of ten seconds ago. */
  _pick(name, n) {
    let last = this._heard.get(name);
    // (longer than that: another file stands behind the name now)
    if (!last || last.length > n >> 1) this._heard.set(name, (last = []));
    let left = Math.floor(this.rng.next() * (n - last.length));
    let k = 0;
    while (last.includes(k) || left-- > 0) k++;
    last.push(k);
    if (last.length > n >> 1) last.shift();
    return k;
  }

  /** A recording, or the synthesised sound while there is none. */
  _sample(ac, name, def, o, out, when) {
    if (this._recording(def, 1) !== 'ready') {
      const S = def.synth;
      if (!S) throw new Error(`sound "${name}" has no recording`);
      // the level of the handle is that of the recording: bring the stand-in to its own
      const db = S.level + (S.cal || 0) - def.level - (def.cal || 0);
      if (Math.abs(db) > 0.1) {
        const g = ac.createGain();
        g.gain.value = Math.pow(10, db / 20);
        g.connect(out);
        out = g;
      }
      return this._instantiate(ac, name, S, o, out, when);
    }
    if (def.create) return def.create(ac, out, { ...o, when }, this._kitFor(ac));
    const s = this.samples.get(def.file);
    const n = s.cuts.length;
    const k = Number.isInteger(o.variant) ? ((o.variant % n) + n) % n : this._pick(name, n);
    const pitch = o.freq && def.baseFreq ? o.freq / def.baseFreq : 1;
    const jit = def.jitter || JITTER;
    const loop = !!def.loop;
    const jr = loop ? 1 : 1 + jit[0] * (2 * this.rng.next() - 1);
    const jg = loop ? 1 : Math.pow(10, (jit[1] * (2 * this.rng.next() - 1)) / 20);
    const g = ac.createGain();
    g.gain.value = s.gain * jg;
    g.connect(out);
    const rate = Math.max(0.05, finite(o.rate, 1)) * pitch * jr;
    const srcs = [];
    let duration = 0;
    if (loop && def.wide && typeof ac.createStereoPanner === 'function') {
      const at = this.rng.next();
      for (const side of [-1, 1]) {
        const p = ac.createStereoPanner();
        p.pan.value = side * def.wide;
        p.connect(g);
        srcs.push(playCut(ac, s, k, p, { when, rate: rate * (1 + side * 0.012), loop, at: (at + (side > 0 ? 0.37 + 0.26 * this.rng.next() : 0)) % 1 }).src);
      }
    } else {
      const c = playCut(ac, s, k, g, { when, rate, loop, at: this.rng.next() * 0.98, part: o.part });
      srcs.push(c.src);
      duration = c.length;
    }
    return {
      duration,
      stop: (t) => {
        for (const src of srcs) {
          try {
            src.stop(t);
          } catch {
            /* already stopped */
          }
        }
      },
      setRate: (r, t) => {
        for (const src of srcs) this._ramp(src.playbackRate, Math.max(0.05, r) * pitch * jr, t, 0.1);
      },
    };
  }

  /** One stroke of a sequence: the recording of the sound, or its rendering. */
  _stroke(ac, name) {
    const d = this.library.get(name);
    if (!d) return null;
    if (d.kind === 'sample' && !d.create && this._recording(d, 1) === 'ready') {
      const s = this.samples.get(d.file);
      const [at, length] = s.cuts[Math.floor(this.rng.next() * s.cuts.length)];
      return { buffer: s.buffer, at, length, gain: s.gain, baseFreq: d.baseFreq };
    }
    const b = d.kind === 'sample' ? d.synth : d;
    if (!b || b.kind !== 'buffer') return null;
    const buffer = this._buffer(ac, name, this._variant(name, b, Math.floor(this.rng.next() * (b.variants || 1))));
    return buffer && { buffer, at: 0, length: buffer.duration, gain: 1, baseFreq: b.baseFreq };
  }

  /** A sequence voice: strokes of buffer sounds scheduled 0.3 s ahead (`tick`). */
  _sequence(ac, def, o, out, when) {
    const rng = new Rng(seedFrom('seq', o.seed ?? Math.floor(this.rng.next() * 1e9)));
    const notes = def.score(o, rng) || [];
    const offset = Math.max(0, finite(o.offset, 0));
    let i = 0;
    while (i < notes.length && notes[i][0] < offset) i++;
    const live = new Set();
    let tail = 0;
    for (const n of notes) {
      const b = this._stroke(ac, n[1]);
      if (b) tail = Math.max(tail, n[0] + b.length * ((b.baseFreq || n[2] || 1) / (n[2] || b.baseFreq || 1)));
    }
    const engine = this;
    let stopAt = Infinity;
    const inst = {
      duration: Math.max(0.1, tail - offset),
      tick(until) {
        while (i < notes.length) {
          const [t, name, freq, g] = notes[i];
          const at = when + t - offset;
          if (at > until || at >= stopAt) break;
          i++;
          const b = engine._stroke(ac, name);
          if (!b) continue;
          const src = ac.createBufferSource();
          src.buffer = b.buffer;
          src.playbackRate.value = freq && b.baseFreq ? freq / b.baseFreq : 1;
          const gn = ac.createGain();
          gn.gain.value = finite(g, 1) * b.gain;
          src.connect(gn);
          gn.connect(out);
          src.start(Math.max(at, ac.currentTime), b.at, b.length);
          live.add(src);
          src.onended = () => {
            live.delete(src);
            try {
              gn.disconnect();
            } catch {
              /* ignore */
            }
          };
        }
      },
      stop(t) {
        stopAt = t;
        for (const s of live) {
          try {
            s.stop(t);
          } catch {
            /* ignore */
          }
        }
      },
    };
    inst.tick(when + 0.3);
    return inst;
  }

  /** Fade a voice out and stop it; the handle dies. */
  _stop(h, fade = 0.15) {
    if (!h || !h.alive) return;
    h.alive = false;
    this.loops.delete(h);
    if (h.voice) this._fadeOut(h, fade);
  }

  /** Fade a loop out and drop its nodes; the handle stays alive (virtual) and may come back. */
  _virtualize(h, fade) {
    if (h.voice) this._fadeOut(h, fade);
  }

  _fadeOut(h, fade) {
    const v = h.voice;
    if (!v || v.dying || !this.ac) return;
    const t = this.ac.currentTime;
    v.dying = true;
    fade = Math.max(0.01, fade);
    try {
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    } catch {
      /* ignore */
    }
    this._ramp(v.gain.gain, 0, t, fade / 4);
    try {
      if (v.inst) v.inst.stop(t + fade + 0.05);
    } catch {
      /* ignore */
    }
    v.killAt = t + fade + 0.1;
  }

  /** The recording of a loop has come: fade its stand-in out under it. */
  _swap(h) {
    this._fadeOut(h, SWAP);
    this._ghosts.push(h.voice);
    h.voice = null;
    this.active.delete(h);
    this._realize(h, this.ac.currentTime, SWAP);
  }

  /** Disconnect the stand-ins that have faded out. */
  _sweep(t) {
    for (let i = this._ghosts.length - 1; i >= 0; i--) {
      if (t < this._ghosts[i].killAt) continue;
      this._cut(this._ghosts[i]);
      this._ghosts.splice(i, 1);
    }
  }

  _cut(v) {
    for (const n of [v.gain, v.lp, v.pan]) {
      if (!n) continue;
      try {
        n.disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  /** Disconnect a finished voice. */
  _release(h) {
    const v = h.voice;
    this.active.delete(h);
    if (!v) return;
    h.voice = null;
    try {
      if (v.inst && !v.dying) v.inst.stop(this.ac.currentTime);
    } catch {
      /* ignore */
    }
    this._cut(v);
    if (!h.loop) h.alive = false;
    h._prevDist = -1;
  }

  /* ------------------------------------------------------------------------------------- buffers */

  _kitFor(ac) {
    if (ac === this.ac) return this.kit;
    return {
      noise: (c, st) => this._noiseBuffer(ac, c, st),
      control: () => this._controlBuffer(ac),
      buffer: (name, v = 0) => this._buffer(ac, name, v),
      sample: this.kit.sample,
      random: () => this.rng.next(),
    };
  }

  /** The synthesised sound of a name (itself, or what stands behind its recording). */
  _synth(name) {
    const d = this.library.get(name);
    return d && d.kind === 'sample' ? d.synth : d;
  }

  /**
   * What there is of a recording: `ready` (every file of it decoded), `wait` (asked for, not long ago), `synth`
   * (missing, failed or slow: the synthesised sound plays).
   */
  _recording(def, prio) {
    const S = this.samples;
    if (!S) return 'synth';
    const files = def.files || (def._files || (def._files = [def.file]));
    let state = 'ready';
    for (const id of files) {
      const st = S.state(id);
      if (st === 'ready') continue;
      if (st === 'none') {
        // the index itself may still be on its way
        if (this._bankAt < 0) this._bankAt = S.time;
        if (!S.pending || S.time - this._bankAt > PATIENCE) return 'synth';
        state = 'wait';
        continue;
      }
      S.want(id, prio);
      if (st === 'failed' || S.waited(id) > PATIENCE) state = 'synth';
      else if (state === 'ready') state = 'wait';
    }
    return state;
  }

  _touch(def) {
    for (const id of def.files || (def._files || (def._files = [def.file]))) this.samples.touch(id);
  }

  /** Is the data of a buffer sound here? If not, it is asked for. */
  _has(name, variant) {
    const key = `${name}#${variant}`;
    if (!this._render || DATA.has(key) || this._local.has(key)) return true;
    // a sound another system defined is known only here
    const own = this._synth(name);
    if (!own || !LIBRARY[name] || LIBRARY[name].recipe !== own.recipe) return true;
    if (!this._asked.has(key)) {
      this._asked.add(key);
      this._render(name, variant).then(
        (d) => {
          this._asked.delete(key);
          if (!DATA.has(key)) DATA.set(key, d);
        },
        () => {
          this._asked.delete(key);
          this._local.add(key);
        },
      );
    }
    return false;
  }

  /** Can a sound start now: every buffer it is made of there in one variant at least? */
  _ready(h) {
    let def = h.def;
    if (def.kind === 'sample') {
      const st = this._recording(def, h.audibility);
      if (st !== 'synth') return st === 'ready';
      def = def.synth;
      if (!def) return false; // only a recording: silent without it
    }
    if (!this._render || def.kind === 'live') return true;
    if (def.kind === 'buffer') return this._has(h.name, this._variant(h.name, def, 0));
    let all = true;
    for (const n of def.score(h.o, new Rng(1)) || []) {
      let d = this.library.get(n[1]);
      if (d && d.kind === 'sample') {
        const st = this._recording(d, h.audibility);
        if (st === 'wait') all = false;
        if (st !== 'synth') continue;
        d = d.synth;
      }
      if (d && d.kind === 'buffer' && !this._has(n[1], 0)) all = false;
    }
    return all;
  }

  /** The variant wanted, or another one while that is still being rendered. */
  _variant(name, def, wanted) {
    if (this._has(name, wanted)) return wanted;
    for (let v = 0; v < (def.variants || 1); v++) if (DATA.has(`${name}#${v}`)) return v;
    return wanted;
  }

  /** The one-shots whose buffers have come; those too late are dropped. */
  _playLate() {
    const t = this.ac.currentTime;
    for (let i = this._late.length - 1; i >= 0; i--) {
      const [h, when] = this._late[i];
      const over = !h.alive || t > when + (h.def.late || LATE);
      if (!over && !this._ready(h)) continue;
      this._late.splice(i, 1);
      if (over) {
        h.alive = false;
        this.counters.dropped++;
        continue;
      }
      this._realize(h, Math.max(when, t), 0);
      this.counters.played++;
    }
  }

  /** The AudioBuffer of a buffer sound (rendered on first use). */
  _buffer(ac, name, variant = 0) {
    const key = `${name}#${variant}`;
    let b = this._abuf.get(key);
    if (b) return b;
    const def = this._synth(name);
    if (!def || !def.recipe) return null;
    const d = renderData(name, def, variant);
    b = ac.createBuffer(d.channels.length, d.channels[0].length, d.sr);
    for (let c = 0; c < d.channels.length; c++) b.copyToChannel(d.channels[c], c);
    this._abuf.set(key, b);
    return b;
  }

  _noiseBuffer(ac, colour, stereoWanted) {
    const key = `${colour}${stereoWanted ? '2' : '1'}`;
    let b = this._noise.get(key);
    if (b) return b;
    const sr = Math.min(48000, ac.sampleRate || 44100);
    const ch = stereoWanted ? 2 : 1;
    const n = len(sr, 4.4);
    b = ac.createBuffer(ch, len(sr, 4), sr);
    for (let c = 0; c < ch; c++) {
      const a = fillNoise(new Float32Array(n), colour, new Rng(seedFrom('noise', colour, c)));
      // brown noise wanders: remove its DC and the sub-audio drift (it only eats headroom)
      if (colour === 'brown') {
        let m = 0;
        for (let i = 0; i < n; i++) m += a[i];
        m /= n;
        for (let i = 0; i < n; i++) a[i] -= m;
        const hp = new Biquad('highpass', 35, 0.7, sr);
        for (let i = 0; i < n; i++) a[i] = hp.run(a[i]);
      }
      const s = seamless(a, sr, 0.4);
      b.copyToChannel(s.subarray(0, b.length), c);
    }
    this._noise.set(key, b);
    return b;
  }

  _controlBuffer(ac) {
    let b = this._noise.get('control');
    if (b) return b;
    const sr = 8000;
    const seconds = 64;
    const n = sr * seconds;
    b = ac.createBuffer(1, n, sr);
    const a = new Float32Array(n);
    const d = drift(new Rng(seedFrom('control')), 1, sr);
    for (let i = 0; i < n; i++) a[i] = d();
    b.copyToChannel(seamless(a, sr, 1).subarray(0, n), 0);
    this._noise.set('control', b);
    return b;
  }

  /**
   * Render buffer sounds ahead of time, one per frame (so the first footstep or the noon gun never stalls a
   * frame). Names that are not buffer sounds are ignored.
   * @param {string[]} names
   */
  warm(names) {
    for (const n of names) {
      const r = this.resolve(n, {});
      if (r && r.def.kind === 'sample') {
        // the recording; its stand-in is rendered only if it has to stand in
        this._recording(r.def, 0);
        continue;
      }
      if (!r || r.def.kind !== 'buffer') continue;
      for (let v = 0; v < (r.def.variants || 1); v++) this._warm.push([r.name, v]);
    }
  }

  _warmOne() {
    if (this._render && this._asked.size >= 2) return;
    const job = this._warm.shift();
    if (job && this.ac && this._has(job[0], job[1])) this._buffer(this.ac, job[0], job[1]);
  }

  /* --------------------------------------------------------------------------------- measurement */

  /**
   * Render a sound offline (OfflineAudioContext) and measure it: is it silent, does it clip, how long does it
   * last, where is its spectral centroid. The level of the library is not applied (the raw sound at gain 1).
   * @param {string} name
   * @param {Object} [o] options of the sound, plus `seconds` (render length; default: the one-shot's duration
   *   + 0.5 s, 4 s for loops), `sampleRate` (default 44100), `synth` (true: the stand-in of a recording) and
   *   `pcm` (true: the result carries the samples as `channels`)
   * @returns {Promise<(import('./dsp.js').SoundMetrics & {name: string})|null>} null without OfflineAudioContext
   */
  async measure(name, o = {}) {
    if (!this.OAC) return null;
    const r = this.resolve(name, o);
    if (!r) throw new Error(`no sound "${name}"`);
    // a recording: give its files ten seconds to come
    if (r.def.kind === 'sample') for (let k = 0; k < 100 && !o.synth && this._recording(r.def, 9) === 'wait'; k++) await new Promise((done) => setTimeout(done, 100));
    if (o.synth && r.def.synth) r.def = r.def.synth;
    const sr = o.sampleRate || 44100;
    let seconds = o.seconds;
    if (!seconds) {
      if (r.def.loop) seconds = 4;
      else {
        // a first pass on a short context to learn the duration
        const probe = new this.OAC(2, sr, sr);
        const inst = this._instantiate(probe, r.name, r.def, { ...r.o }, probe.destination, 0);
        seconds = Math.min(30, finite(inst.duration, 2) + 0.5);
      }
    }
    const oac = new this.OAC(2, Math.ceil(sr * seconds), sr);
    const inst = this._instantiate(oac, r.name, r.def, { ...r.o }, oac.destination, 0);
    if (inst && typeof inst.tick === 'function') inst.tick(Infinity);
    const buf = await oac.startRendering();
    const chans = [];
    for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
    return { name: r.name, ...analyze(chans, sr), ...(o.pcm ? { channels: chans, sr } : null) };
  }

  /* ---------------------------------------------------------------------------------------- misc */

  _error(err) {
    this.counters.errors++;
    if (this.counters.errors <= 5) console.warn('[audio]', err && err.message ? err.message : err);
  }

  /** JSON-safe state for the debug overlay and tests. */
  stats() {
    let spatial = 0;
    let beds = 0;
    for (const h of this.active) {
      if (!h.voice) continue;
      if (h.spatial) spatial++;
      else beds++;
    }
    let virtual = 0;
    for (const h of this.loops) if (!h.voice) virtual++;
    return {
      state: this.state,
      error: this.error,
      voices: spatial,
      beds,
      loops: this.loops.size,
      virtual,
      buffers: this._abuf.size,
      samples: this.samples ? this.samples.stats() : null,
      place: { ...this.place },
      ...this.counters,
    };
  }

  dispose() {
    this.disposed = true;
    this.stopAll(0.05);
    for (const h of [...this.active]) this._release(h);
    this.loops.clear();
    if (this.ac) {
      try {
        const p = this.ac.close();
        if (p && p.catch) p.catch(() => {});
      } catch {
        /* ignore */
      }
    }
    this.ac = null;
  }
}

export { DEAD };
