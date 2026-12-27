import { describe, it, expect, vi } from 'vitest';
import { PerspectiveCamera } from 'three';
import { LIBRARY, ALIASES, DISPATCH, GROUPS, stepName, scoreQuarter, scoreHour, scoreBlagovest, scoreTrezvon, scoreCarillon } from '../src/audio/library.js';
import { AudioEngine, renderData, dbToGain, airCutoff } from '../src/audio/engine.js';
import { analyze as measureData, Rng, Biquad, seamless } from '../src/audio/dsp.js';
import { makeImpulse, REVERB } from '../src/audio/reverb.js';
import { summarize, analyze as hear, cellAt, BIT, wayLevel } from '../src/audio/place.js';
import { marksBetween, ringings, dayOfWeek, Schedule } from '../src/audio/schedule.js';
import { activity } from '../src/audio/ambience.js';
import { cityModule, useCity } from '../src/cities/index.js';
import SPB from '../src/cities/spb/sounds.js';

/* ------------------------------------------------------------------------------- a fake WebAudio */

class FakeParam {
  constructor(v = 0) {
    this.value = v;
  }
  setValueAtTime(v) {
    this.value = v;
    return this;
  }
  setTargetAtTime(v) {
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v) {
    this.value = v;
    return this;
  }
  exponentialRampToValueAtTime(v) {
    this.value = v;
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
  cancelAndHoldAtTime() {
    return this;
  }
  setValueCurveAtTime() {
    return this;
  }
}

class FakeNode {
  constructor(ac, kind) {
    this.ac = ac;
    this.kind = kind;
    for (const [k, v] of Object.entries({ gain: 1, frequency: 350, Q: 1, detune: 0, playbackRate: 1, pan: 0, offset: 1, threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 })) {
      this[k] = new FakeParam(v);
    }
    this.type = 'lowpass';
    this.buffer = null;
    this.loop = false;
    this.started = false;
    this.stopped = false;
    this.outs = new Set();
    ac.nodes.push(this);
  }
  connect(t) {
    if (!t) throw new TypeError('connect to nothing');
    this.outs.add(t);
    return t;
  }
  disconnect() {
    this.outs.clear();
  }
  start() {
    if (this.started) throw new Error('InvalidStateError: started twice');
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}

class FakeBuffer {
  constructor(ch, length, sr) {
    if (!(length > 0)) throw new Error('empty buffer');
    this.numberOfChannels = ch;
    this.length = length;
    this.sampleRate = sr;
    this.duration = length / sr;
    this.data = Array.from({ length: ch }, () => new Float32Array(length));
  }
  copyToChannel(a, c) {
    this.data[c].set(a.subarray(0, this.length));
  }
  getChannelData(c) {
    return this.data[c];
  }
}

function fakeContext({ resumes = true } = {}) {
  return class FakeAudioContext {
    constructor() {
      this.nodes = [];
      this.state = 'suspended';
      this.currentTime = 0;
      this.sampleRate = 48000;
      this.destination = new FakeNode(this, 'destination');
      FakeAudioContext.last = this;
    }
    resume() {
      if (resumes) this.state = 'running';
      return Promise.resolve();
    }
    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }
    close() {
      this.state = 'closed';
      return Promise.resolve();
    }
    createBuffer(ch, length, sr) {
      return new FakeBuffer(ch, length, sr);
    }
  };
}
function withFactories(C) {
  for (const m of ['Gain', 'BiquadFilter', 'StereoPanner', 'DynamicsCompressor', 'Convolver', 'BufferSource', 'Oscillator', 'ConstantSource']) {
    C.prototype[`create${m}`] = function () {
      return new FakeNode(this, m);
    };
  }
  return C;
}

const camera = (x = 0, y = 1.7, z = 0) => ({ matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1] } });

function runningEngine(extra = {}) {
  const AC = withFactories(fakeContext());
  const e = new AudioEngine({ AudioContext: AC, OfflineAudioContext: null, ...extra });
  e.unlock();
  e.update(0.016, camera(), { night: 0, time: 12, dayOfYear: 150 });
  return e;
}

/* ------------------------------------------------------------------------------------- the sounds */

const bufferNames = Object.keys(LIBRARY).filter((n) => LIBRARY[n].kind === 'buffer');

describe('sound library: every buffer recipe', () => {
  const metrics = new Map();
  for (const name of bufferNames) metrics.set(name, null);

  it.each(bufferNames)('%s renders, is not silent, does not clip, has a sensible length and spectrum', (name) => {
    const def = LIBRARY[name];
    const d = renderData(name, def, 0);
    expect(d.channels.length === 1 || d.channels.length === 2).toBe(true);
    for (const c of d.channels) {
      expect(c).toBeInstanceOf(Float32Array);
      for (let i = 0; i < c.length; i += 97) expect(Number.isFinite(c[i])).toBe(true);
    }
    const m = measureData(d.channels, d.sr);
    metrics.set(name, m);
    expect(m.silent).toBe(false);
    expect(m.clipped).toBe(0);
    expect(m.peak).toBeGreaterThan(0.1);
    expect(m.peak).toBeLessThan(0.999);
    expect(m.duration).toBeGreaterThan(0.03);
    // (a band organ plays its two tunes through)
    expect(m.seconds).toBeLessThan(name === 'carousel.organ' ? 60 : 20);
    expect(m.centroid).toBeGreaterThan(60);
    expect(m.centroid).toBeLessThan(10000);
    if (def.loop) {
      // a loop is seamless: the joint is no louder a jump than the signal makes anyway
      for (const c of d.channels) {
        let step = 0;
        for (let i = 1; i < c.length; i++) step = Math.max(step, Math.abs(c[i] - c[i - 1]));
        expect(Math.abs(c[c.length - 1] - c[0])).toBeLessThanOrEqual(step * 1.05 + 1e-6);
      }
    }
  });

  it('carries the character of each sound (relations of the spectra)', () => {
    const m = (n) => {
      const d = renderData(n, LIBRARY[n], 0);
      return measureData(d.channels, d.sr);
    };
    expect(m('bell.big').centroid).toBeLessThan(m('bell.middle').centroid);
    expect(m('bell.middle').centroid).toBeLessThan(m('bell.small').centroid);
    expect(m('bell.big').duration).toBeGreaterThan(6); // a big bell rings on
    expect(m('cannon').low).toBeGreaterThan(0.5);
    expect(m('cannon.street').centroid).toBeLessThan(m('cannon').centroid); // muffled
    expect(m('thunder').centroid).toBeLessThan(300);
    expect(m('step.gravel').high).toBeGreaterThan(m('step.asphalt').high); // crunch
    expect(m('step.wood').centroid).toBeLessThan(m('step.setts').centroid); // hollow
    expect(m('rain').high).toBeGreaterThan(0.3); // a hiss
    expect(m('tits').centroid).toBeGreaterThan(4000);
    expect(m('pigeon.coo').centroid).toBeLessThan(1000); // a low coo
    expect(m('car.passby').duration).toBeGreaterThan(3);
  });

  it('renders deterministically (seeded by name and variant)', () => {
    const def = { ...LIBRARY['crow.caw'] };
    const a = def.recipe(def.sr, new Rng(7), {});
    const b = def.recipe(def.sr, new Rng(7), {});
    expect(Array.from(a.slice(0, 200))).toEqual(Array.from(b.slice(0, 200)));
  });

  it('has a sound for every footstep surface', () => {
    for (const s of ['asphalt', 'sett', 'setts', 'paving_stones', 'slabs', 'granite', 'gravel', 'grass', 'ground', 'earth', 'metal', 'wood', 'water', 'concrete']) {
      expect(LIBRARY[stepName(s, {})], s).toBeTruthy();
    }
    expect(stepName('asphalt', { wet: 0.8 })).toBe('step.wet');
    expect(stepName('asphalt', { snow: 0.8 })).toBe('step.snow');
    expect(stepName('water', { snow: 0.8 })).toBe('step.water');
  });

  it('every alias and every note of every score points at a sound', () => {
    for (const [name, [target]] of Object.entries(ALIASES)) expect(LIBRARY[target], name).toBeTruthy();
    const r = new Rng(3);
    const scores = [
      scoreQuarter({ count: 4 }, r),
      scoreHour({ hours: 12 }, r),
      scoreBlagovest({ duration: 60 }, r),
      scoreTrezvon({ bursts: 2 }, r),
      scoreCarillon({}, r),
    ];
    for (const notes of scores) {
      expect(notes.length).toBeGreaterThan(0);
      let prev = -Infinity;
      for (const [t, name, f, g] of notes) {
        expect(LIBRARY[name], name).toBeTruthy();
        expect(t).toBeGreaterThanOrEqual(prev);
        expect(Number.isFinite(f) && f > 0).toBe(true);
        expect(g).toBeGreaterThan(0);
        prev = t;
      }
    }
    expect(scoreHour({ hours: 3 }, r).filter((n) => n[1] === 'bell.hour').length).toBe(3);
  });

  it('defines every group and level sensibly', () => {
    for (const [name, def] of Object.entries(LIBRARY)) {
      expect(GROUPS, name).toContain(def.group);
      expect(def.level, name).toBeGreaterThan(20);
      expect(def.level, name).toBeLessThan(130);
      expect(['buffer', 'live', 'sequence'], name).toContain(def.kind);
    }
    expect(dbToGain(75)).toBeCloseTo(1);
    expect(dbToGain(55)).toBeCloseTo(0.1);
    expect(airCutoff(0)).toBe(20000);
    expect(airCutoff(60)).toBe(10000);
  });
});

/* ------------------------------------------------------------------------------------- the engine */

describe('audio engine without sound', () => {
  it('is harmless without WebAudio', () => {
    const e = new AudioEngine({ AudioContext: null, OfflineAudioContext: null });
    expect(e.state).toBe('unavailable');
    expect(e.unlock()).toBe(false);
    const h = e.playAt('tram.bell', { x: 1, y: 0, z: 1 });
    expect(h.playing).toBe(false);
    h.setGain(1);
    h.stop();
    const l = e.loopOn('car.engine', () => ({ x: 0, y: 0, z: 5 }), { gain: 0 });
    l.setGain(0.5);
    l.setRate(1.2);
    l.set('speed', 4);
    l.stop();
    expect(() => e.update(0.016, camera(), {})).not.toThrow();
    expect(() => e.configure({ master: 0.2, groups: { bells: 0 } })).not.toThrow();
    expect(() => e.setPlace({ reverb: 'yard', muffle: 1 })).not.toThrow();
    expect(() => e.suspend()).not.toThrow();
    expect(() => e.resume()).not.toThrow();
    expect(() => e.dispose()).not.toThrow();
  });

  it('is harmless when the context cannot be created', () => {
    const e = new AudioEngine({
      AudioContext: class {
        constructor() {
          throw new Error('NotAllowedError');
        }
      },
      OfflineAudioContext: null,
    });
    expect(e.state).toBe('locked');
    expect(e.unlock()).toBe(false);
    expect(e.state).toBe('unavailable');
    expect(e.unlock()).toBe(false);
    expect(e.playAt('cannon', { x: 0, y: 0, z: 0 }).playing).toBe(false);
    expect(() => e.update(0.016, camera(), {})).not.toThrow();
  });

  it('stays silent while the context stays suspended (no gesture)', () => {
    const AC = withFactories(fakeContext({ resumes: false }));
    const e = new AudioEngine({ AudioContext: AC, OfflineAudioContext: null });
    expect(e.state).toBe('locked');
    expect(e.unlock()).toBe(true);
    expect(e.state).toBe('suspended');
    expect(e.playAt('tram.bell', { x: 1, y: 0, z: 1 }).playing).toBe(false);
    const l = e.loopOn('amb.city', null, { gain: 1 });
    e.update(0.016, camera(), {});
    expect(l.playing).toBe(false);
    expect(l.alive).toBe(true);
  });
});

describe('audio engine with a running context', () => {
  it('plays a one-shot near the listener and culls one beyond hearing distance', () => {
    const e = runningEngine();
    expect(e.state).toBe('running');
    const near = e.playAt('tram.bell', { x: 10, y: 1, z: 0 });
    expect(near.playing).toBe(true);
    expect(e.playAt('tram.bell', { x: 400, y: 1, z: 0 }).playing).toBe(false);
    expect(e.counters.culled).toBe(1);
    // bells and the gun carry beyond the setting
    expect(e.playAt('cannon', { x: 2000, y: 8, z: 0 }).playing).toBe(true);
    expect(e.playAt('nonexistent.sound', { x: 1, y: 0, z: 0 }).playing).toBe(false);
    expect(e.counters.errors).toBe(0);
  });

  it('delays by distance / 340 with travel', () => {
    const e = runningEngine();
    const ac = e.ac;
    const before = ac.nodes.length;
    e.playAt('cannon', { x: 3400, y: 0, z: 0 }, { travel: true });
    const src = ac.nodes.slice(before).find((n) => n.kind === 'BufferSource');
    expect(src).toBeTruthy();
    // the fake records no start time, so check the voice's kill time instead: >= 10 s of travel + the sound
    const h = [...e.active].find((x) => x.name === 'cannon');
    expect(h.voice.killAt).toBeGreaterThan(10);
  });

  it('renders buffers elsewhere: a loop waits for its sound, a one-shot comes a little late or not at all', async () => {
    const asked = [];
    const tone = () => ({ channels: [new Float32Array(3200).fill(0.1)], sr: 32000 });
    const e = runningEngine({
      render: (name, variant) => {
        let done;
        const p = new Promise((res) => (done = res));
        asked.push({ name, variant, done: () => done(tone()) });
        return p;
      },
    });
    e.define('step.probe', { ...LIBRARY['crow.caw'], recipe: (sr) => new Float32Array(sr) });
    expect(e.playAt('step.probe', { x: 2, y: 0, z: 0 }).playing).toBe(true); // not of the library: rendered here
    const bed = Object.keys(LIBRARY).find((n) => LIBRARY[n].kind === 'buffer' && LIBRARY[n].loop);
    for (const n of ['crow.caw', bed]) e.define(n, LIBRARY[n]); // forgets what other tests have rendered
    const loop = e.loopOn(bed, null, { gain: 1 });
    const shot = e.playAt('crow.caw', { x: 1, y: 0, z: 0 });
    const late = e.playAt('crow.caw', { x: 1, y: 0, z: 0 });
    late.stop();
    e.update(0.3, camera(), {});
    expect([loop.playing, shot.playing]).toEqual([false, false]);
    expect(new Set(asked.map((a) => a.name))).toEqual(new Set(['crow.caw', bed]));
    for (const a of asked) a.done();
    await new Promise((r) => setTimeout(r, 0));
    e._reselectAt = 0;
    e.update(0.3, camera(), {});
    expect([loop.playing, shot.playing, late.playing]).toEqual([true, true, false]);
    expect(e.counters.errors).toBe(0);
  });

  it('keeps to the voice limit, stealing the quietest', () => {
    const e = runningEngine();
    e.configure({ voices: 4 });
    for (let k = 0; k < 10; k++) e.playAt('crow.caw', { x: 100 - k * 9, y: 0, z: 0 });
    let n = 0;
    for (const h of e.active) if (h.spatial && h.voice && !h.voice.dying) n++;
    expect(n).toBeLessThanOrEqual(4);
    expect(e.counters.stolen).toBeGreaterThan(0);
  });

  it('starts loops asked for before the gesture, and chooses the loudest loops', () => {
    const AC = withFactories(fakeContext());
    const e = new AudioEngine({ AudioContext: AC, OfflineAudioContext: null });
    e.configure({ voices: 3 });
    const loops = [];
    for (let k = 0; k < 6; k++) loops.push(e.loopOn('car.engine', { x: 5 + k * 10, y: 0, z: 0 }));
    const bed = e.loopOn('amb.city', null, { gain: 0.5 });
    const quiet = e.loopOn('amb.leaves', null, { gain: 0 });
    expect(loops.every((h) => !h.playing)).toBe(true);
    e.unlock();
    e.update(0.016, camera(), { night: 0 });
    expect(loops.filter((h) => h.playing).length).toBe(3);
    expect(loops[0].playing && loops[1].playing && loops[2].playing).toBe(true);
    expect(bed.playing).toBe(true);
    expect(quiet.playing).toBe(false);
    quiet.setGain(1);
    e.ac.currentTime += 1;
    e.update(0.016, camera(), { night: 0 });
    expect(quiet.playing).toBe(true);
    loops[0].stop();
    expect(loops[0].alive).toBe(false);
    expect(e.counters.errors).toBe(0);
  });

  it('can instantiate every sound of the library (live graphs, buffers, sequences)', () => {
    const e = runningEngine();
    e.configure({ voices: 400 });
    for (const name of Object.keys(LIBRARY)) {
      const def = LIBRARY[name];
      const o = { speed: 8, wet: 0.5, count: 2, hours: 3, duration: 20, bursts: 1, gain: 1 };
      if (def.loop) {
        const h = e.loopOn(name, { x: 3, y: 1, z: 0 }, o);
        expect(h.alive, name).toBe(true);
      } else {
        e.playAt(name, { x: 3, y: 1, z: 0 }, o);
      }
    }
    e.ac.currentTime = 0.5;
    e.update(0.016, camera(), { night: 0.5, wind: { x: 1, z: 0 }, windSpeed: 9, rain: 0.5 });
    for (let k = 0; k < 20; k++) {
      e.ac.currentTime += 0.3;
      e.update(0.3, camera(0, 1.7, k), { night: 0.5, windSpeed: 9 });
    }
    expect(e.counters.errors).toBe(0);
    expect(e.stats().loops).toBeGreaterThan(10);
    // renders every buffer of the library: ~2.3 s on an idle 4-core machine, ~3.7 s with all cores busy
  }, 60000);

  it('resolves the names other systems use', () => {
    const e = new AudioEngine({ AudioContext: null });
    for (const n of ['birds.crow', 'birds.gull', 'birds.gull_bh', 'birds.pigeon_coo', 'birds.pigeon_flush', 'birds.sparrows', 'birds.splash', 'birds.tits', 'birds.jackdaw', 'birds.mallard']) {
      expect(e.has(n), n).toBe(true);
      expect(e.resolve(n), n).toBeTruthy();
    }
    for (const n of ['traffic.engine', 'traffic.tyres', 'traffic.bed', 'traffic.horn', 'people.crowd', 'rain', 'rain-roof', 'wind', 'thunder']) {
      expect(e.resolve(n), n).toBeTruthy();
    }
    expect(e.resolve('traffic.engine').name).toBe('car.engine');
    const st = e.resolve('people.step', { surface: 'sett' });
    expect(st.name).toBe('step.setts');
    expect(st.def.level).toBe(DISPATCH['people.step'].level);
    expect(e.resolve('step', { surface: 'grass' }).name).toBe('step.grass');
    expect(e.resolve('people.step', { surface: 'asphalt', wet: 1 }).name).toBe('step.wet');
  });

  it('accepts sounds defined by other systems', () => {
    const e = runningEngine();
    e.define('kiosk.beep', { group: 'ambience', level: 60, ref: 1, recipe: (sr) => new Float32Array(sr * 0.1).map((_, i) => 0.3 * Math.sin(i * 0.3)) });
    expect(e.playAt('kiosk.beep', { x: 2, y: 0, z: 0 }).playing).toBe(true);
    const stop = vi.fn();
    e.define('kiosk.hum', (ac, out) => {
      const o = ac.createOscillator();
      o.connect(out);
      o.start();
      return { stop };
    }, { loop: true });
    const h = e.loopOn('kiosk.hum', { x: 2, y: 0, z: 0 });
    e.ac.currentTime += 1;
    e.update(0.016, camera(), {});
    expect(h.playing).toBe(true);
    h.stop(0.1);
    expect(stop).toHaveBeenCalled();
  });

  it('sets the place without clicks (ramps) and applies settings', () => {
    const e = runningEngine();
    e.setPlace({ reverb: 'yard', muffle: 1 });
    expect(e.place.reverb).toBe('yard');
    expect(e.place.wet).toBe(REVERB.yard.wet);
    e.configure({ master: 0.3, groups: { traffic: 0 } });
    expect(e._master.gain.value).toBeCloseTo(0.3);
    expect(e.playAt('car.horn', { x: 3, y: 0, z: 0 }).playing).toBe(false); // the group is muted
    e.configure({ enabled: false });
    expect(e.running).toBe(false);
    expect(e.playAt('tram.bell', { x: 3, y: 0, z: 0 }).playing).toBe(false);
    e.configure({ enabled: true });
    e.dispose();
    expect(e.ac).toBe(null);
  });
});

/* ------------------------------------------------------------------------------------- reverb */

describe('reverb impulses', () => {
  it.each(Object.keys(REVERB))('%s is finite, stereo, decays', (preset) => {
    const [l, r] = makeImpulse(16000, preset);
    expect(l.length).toBe(r.length);
    expect(l.length).toBeGreaterThan(1000);
    let e0 = 0;
    let e1 = 0;
    const half = l.length >> 1;
    for (let i = 0; i < l.length; i++) {
      expect(Number.isFinite(l[i])).toBe(true);
      if (i < half) e0 += l[i] * l[i];
      else e1 += l[i] * l[i];
    }
    if (!REVERB[preset].echo) expect(e1).toBeLessThan(e0);
    const snow = makeImpulse(16000, preset, { snow: true });
    expect(snow[0].length).toBeLessThanOrEqual(l.length);
  });
});

/* ------------------------------------------------------------------------------------- the place */

const T = 250;
const sq = (e0, n0, e1, n1, cw = false) => {
  const r = [e0, n0, e1, n0, e1, n1, e0, n1].map((v) => Math.round(v * 100));
  if (!cw) return r;
  return [r[0], r[1], r[6], r[7], r[4], r[5], r[2], r[3]];
};

describe('place analysis from tile data', () => {
  it('summarises a tile into a north-up grid', () => {
    const a = summarize({ i: 0, j: 0, buildings: [{ p: [sq(0, 240, 10, 250)] }], water: [{ k: 'river', n: 'Нева', p: [sq(0, 0, 250, 20)] }] }, T);
    const tiles = new Map([['0_0', a]]);
    expect(cellAt(tiles, T, 5, -245) & BIT.BUILDING).toBeTruthy(); // north-west corner
    expect(cellAt(tiles, T, 100, -10) & BIT.NEVA).toBeTruthy(); // south edge
    expect(cellAt(tiles, T, 100, -100)).toBe(0);
    expect(cellAt(tiles, T, 100, 10)).toBe(-1); // the tile to the south is not loaded
  });

  it('hears a closed yard', () => {
    const data = { i: 0, j: 0, buildings: [{ p: [sq(50, 50, 150, 150), sq(85, 85, 115, 115, true)] }] };
    const tiles = new Map([['0_0', summarize(data, T)]]);
    const p = hear(tiles, T, 100, -100);
    expect(p.known).toBe(true);
    expect(p.enclosed).toBeGreaterThanOrEqual(0.8);
    expect(p.space).toBe('yard');
    expect(p.muffle).toBeGreaterThan(0.9);
  });

  it('hears a street canyon with an avenue', () => {
    const data = {
      i: 0,
      j: 0,
      buildings: [{ p: [sq(0, 0, 250, 90)] }, { p: [sq(0, 110, 250, 200)] }],
      ways: [{ k: 'primary', ln: 4, w: 14, pl: [0, 10000, 25000, 10000] }],
    };
    const tiles = new Map([['0_0', summarize(data, T)]]);
    const p = hear(tiles, T, 125, -100);
    expect(p.space).toBe('street');
    expect(p.width).toBeLessThan(26);
    expect(p.roadLevel).toBe(73);
    expect(p.traffic).toBeGreaterThan(70);
    // behind the block the street is much quieter
    const behind = hear(tiles, T, 125, -230);
    expect(behind.traffic).toBeLessThan(p.traffic - 15);
  });

  it('hears the Neva and a garden', () => {
    const data = {
      i: 0,
      j: 0,
      water: [{ k: 'river', n: 'Нева', p: [sq(0, 0, 250, 100)] }],
      areas: [{ k: 'park', p: [sq(0, 150, 250, 250)] }],
      props: [{ k: 'tree', x: 12500, y: 20000 }, { k: 'tree', x: 13000, y: 21000 }],
    };
    const tiles = new Map([['0_0', summarize(data, T)]]);
    const quay = hear(tiles, T, 125, -110);
    expect(quay.water).toBeLessThan(15);
    expect(quay.neva).toBe(true);
    expect(quay.space).toBe('open');
    const park = hear(tiles, T, 125, -200);
    expect(park.green).toBeGreaterThan(0.5);
    expect(park.trees).toBe(2);
  });

  it('knows nothing where no tile is loaded', () => {
    expect(hear(new Map(), T, 10, -10).known).toBe(false);
    expect(wayLevel({ k: 'residential' })).toBe(55);
    expect(wayLevel({ k: 'footway' })).toBe(0);
    expect(wayLevel({ k: 'primary', n: 'Невский проспект' })).toBe(75);
  });
});

/* ------------------------------------------------------------------------------------- schedule */

describe('schedule of the gun and the bells', () => {
  it('finds the marks of the clock', () => {
    expect(marksBetween(11.9, 12.01).map((m) => m.kind)).toEqual(['gun', 'hour']);
    expect(marksBetween(11.9, 12.01)[1].hours).toBe(12);
    expect(marksBetween(0.2, 0.3)).toEqual([{ t: 0.25, kind: 'quarter', count: 1 }]);
    expect(marksBetween(14.7, 15.1).map((m) => m.kind + (m.count || m.hours))).toEqual(['quarter3', 'hour3']);
    expect(marksBetween(12, 12.1)).toEqual([]); // half-open
  });

  it('knows the days of the week of 2026 and the ringings', () => {
    expect(dayOfWeek(1)).toBe(3); // 1 January 2026 was a Thursday
    expect(dayOfWeek(4)).toBe(6); // Sunday
    const tower = { id: 'kazan' };
    const sunday = ringings(4, tower);
    expect(sunday.some((w) => w.kind === 'trezvon' && Math.abs(w.start - (9 + 40 / 60)) < 1e-9)).toBe(true);
    const saturday = ringings(3, tower);
    expect(saturday.some((w) => w.kind === 'trezvon' && w.start === 17.75)).toBe(true);
    const monday = ringings(5, tower);
    expect(monday.map((w) => w.kind)).toEqual(['blagovest', 'blagovest']);
    const easter = SPB.easterDay;
    expect(ringings(easter - 1, tower, easter).some((w) => w.start > 23.8)).toBe(true);
    expect(ringings(10, { id: 'isaac', feasts: true }, easter)).toEqual([]);
  });

  function fakeEngine() {
    const calls = [];
    return { calls, playAt: (name, pos, o) => calls.push({ name, pos, o }) };
  }

  it('fires the noon gun with its travel time, then the chimes', () => {
    const engine = fakeEngine();
    const events = { emitted: [], emit(t, p) { this.emitted.push([t, p]); } };
    const s = new Schedule({ engine, events, places: { gun: { x: 0, y: 8, z: 0 }, chimes: { x: 0, y: 75, z: -100 }, towers: [] }, space: () => 'street' });
    const L = { x: 3400, y: 2, z: 0 };
    s.update({ time: 11.995, dayOfYear: 100 }, L);
    expect(engine.calls.length).toBe(0);
    s.update({ time: 12.0005, dayOfYear: 100 }, L);
    const names = engine.calls.map((c) => c.name);
    expect(names).toEqual(['cannon.street', 'chime.hour']);
    expect(engine.calls[0].o.travel).toBe(true);
    expect(engine.calls[1].o.hours).toBe(12);
    expect(events.emitted[0][0]).toBe('audio:noon-gun');
    expect(events.emitted[0][1].delay).toBeCloseTo(10, 1);
  });

  it('joins a ringing under way after the clock jumps, and fires nothing else', () => {
    const engine = fakeEngine();
    const s = new Schedule({ engine, places: { towers: [{ id: 'kazan', x: 0, y: 40, z: 0, pitch: 128 }] } });
    s.update({ time: 8, dayOfYear: 5 }, { x: 0, y: 0, z: 0 }); // a Monday
    s.update({ time: 9.8, dayOfYear: 5, timeScale: 1 }, { x: 0, y: 0, z: 0 });
    expect(engine.calls.map((c) => c.name)).toEqual(['bells.blagovest']);
    expect(engine.calls[0].o.offset).toBeGreaterThan(0);
    // crossing the start of the evening ringing in small steps starts it from the beginning
    let t = 17.7;
    s.update({ time: t, dayOfYear: 5 }, { x: 0, y: 0, z: 0 });
    while (t < 17.9) s.update({ time: (t += 0.01), dayOfYear: 5 }, { x: 0, y: 0, z: 0 });
    const evening = engine.calls.filter((c) => c.name === 'bells.blagovest');
    expect(evening.length).toBe(2);
    expect(evening[1].o.offset).toBe(0);
  });

  it('wraps around midnight', () => {
    const engine = fakeEngine();
    const s = new Schedule({ engine, places: { chimes: { x: 0, y: 0, z: 0 }, towers: [] } });
    s.update({ time: 23.99, dayOfYear: 10 }, { x: 0, y: 0, z: 0 });
    s.update({ time: 0.01, dayOfYear: 11 }, { x: 0, y: 0, z: 0 });
    expect(engine.calls.map((c) => c.name + c.o.hours)).toEqual(['chime.hour12']);
  });
});

describe('the sound of another city', () => {
  it('Moscow has no gun, no horns, no white nights, no lines of Petersburg; a city without a module is silent', async () => {
    for (const id of ['msk', 'nowhere']) {
      const m = await cityModule(id);
      expect(m.whiteNights).toBe(null);
      expect(m.sounds.gun).toBe(null);
      expect(m.sounds.horns).toBe(null);
      expect(m.sounds.guitar).toBe(null);
      expect(m.sounds.voices).toBe(false);
      expect(m.sounds.touts).toEqual([]);
      expect(m.birds.gulls.share).toBeLessThan(0.5);
      expect(m.birds.gulls.roofs).toBe(false);
    }
    expect((await cityModule('nowhere')).sounds.chimes).toBe(null);
  });

  it('the clock of the Spasskaya tower rings runs of its own bells, one for a quarter, and strikes the hours without waiting for a gun', async () => {
    const { chimes } = (await cityModule('msk')).sounds;
    expect(chimes.landmark).toBe('spasskaya');
    const calls = [];
    const s = new Schedule({ engine: { playAt: (name, pos, o) => calls.push({ name, o }) }, places: { chimes: { x: 0, y: chimes.y, z: 0, ...chimes }, towers: [] } });
    s.update({ time: 11.7, dayOfYear: 100 }, { x: 0, y: 0, z: 0 });
    s.update({ time: 11.76, dayOfYear: 100 }, { x: 0, y: 0, z: 0 });
    s.update({ time: 12.001, dayOfYear: 100 }, { x: 0, y: 0, z: 0 });
    expect(calls.map((c) => c.name)).toEqual(['chime.quarter', 'chime.hour']);
    expect(calls[1].o.delay).toBe(0);
    const quarter = scoreQuarter(calls[0].o);
    expect(quarter.length).toBe(3 * chimes.tune.bells.length);
    // downhill, and one run after another
    for (let k = 1; k < quarter.length; k++) {
      expect(quarter[k][0]).toBeGreaterThan(quarter[k - 1][0]);
      if (k % 8) expect(quarter[k][2]).toBeLessThan(quarter[k - 1][2]);
    }
    const hour = scoreHour(calls[1].o);
    expect(hour.filter((n) => n[1] === 'bell.hour').length).toBe(12);
    expect(hour.every((n) => n.every((v) => typeof v === 'string' || Number.isFinite(v)))).toBe(true);
    // over before the next quarter
    expect(hour.at(-1)[0]).toBeLessThan(80);
  });

  it('the tables are asked of the city shown: Nevsky and the Neva in Petersburg only, a loud Tverskaya in Moscow', async () => {
    const T = 250;
    const water = (n) => ({ i: 0, j: 0, water: [{ n, p: [[0, 0, 25000, 0, 25000, 25000, 0, 25000]] }] });
    const neva = (n) => (cellAt(new Map([['0_0', summarize(water(n), T)]]), T, 100, -100) & BIT.NEVA) !== 0;
    expect(neva('Нева')).toBe(true);
    expect(activity(23, 170).people).toBeGreaterThan(activity(23, 210).people);
    try {
      await useCity('msk');
      expect(neva('Нева')).toBe(false);
      expect(activity(23, 170).people).toBe(activity(23, 210).people);
      expect(wayLevel({ k: 'primary', n: 'Тверская улица' })).toBeGreaterThan(75);
      expect(wayLevel({ k: 'residential', n: 'Садовническая улица' })).toBe(55);
    } finally {
      await useCity('spb');
    }
    expect(wayLevel({ k: 'primary', n: 'Невский проспект' })).toBe(75);
  });
});

describe('ambience activity', () => {
  it('follows the hourly table (quiet at night, busy by day)', () => {
    const night = activity(3.5, 150);
    const day = activity(14, 150);
    expect(night.cars).toBeLessThan(day.cars);
    expect(night.people).toBeLessThan(day.people);
    expect(day.cars).toBeGreaterThan(0.5);
  });
});

describe('dsp helpers', () => {
  it('makes a seamless loop and a stable filter', () => {
    const r = new Rng(1);
    const a = new Float32Array(16000).map(() => r.next() * 2 - 1);
    const s = seamless(a, 8000, 0.2);
    expect(s.length).toBeLessThan(a.length);
    const f = new Biquad('lowpass', 500, 0.7, 16000);
    let peak = 0;
    for (let i = 0; i < 16000; i++) peak = Math.max(peak, Math.abs(f.run(i % 2 ? 1 : -1)));
    expect(peak).toBeLessThan(0.2); // a Nyquist square through a 500 Hz low-pass
  });
});

/* ------------------------------------------------------------------------------------- the system */

describe('audio system (src/audio/audio.js)', () => {
  async function boot(AC) {
    vi.resetModules();
    await (await import('../src/cities/index.js')).useCity('spb'); // a fresh module knows no city yet
    if (AC === undefined) vi.stubGlobal('AudioContext', undefined);
    else vi.stubGlobal('AudioContext', AC);
    const { default: system } = await import('../src/audio/audio.js');
    const { Settings } = await import('../src/core/settings.js');
    const { Events } = await import('../src/core/events.js');
    const events = new Events();
    const settings = new Settings({ events, persist: false });
    const yard = { i: 0, j: 0, buildings: [{ p: [sq(50, 50, 150, 150), sq(85, 85, 115, 115, true)] }] };
    const ctx = {
      events,
      settings,
      env: { time: 11.99, dayOfYear: 150, night: 0, sunAltitude: 0.8, rain: 0, snow: 0, wetness: 0, windSpeed: 3, timeScale: 1 },
      camera: (() => {
        const c = new PerspectiveCamera();
        c.position.set(100, 1.7, -100);
        c.updateMatrixWorld();
        return c;
      })(),
      city: { id: 'spb', tileSize: 250, waterLevel: -2.6, landmarks: [], toWorld: (lat, lon) => ({ x: (lon - 30.3) * 56000, y: 0, z: -(lat - 59.94) * 111000 }) },
      world: {
        tiles: { get: (i, j) => (i === 0 && j === 0 ? { lod: 'near', bytes: new Uint8Array(1), data: yard } : null) },
        ground: { heightAt: () => 0.15, materialAt: () => 'slabs', surfaceAt: () => ({ type: 'land', material: 'slabs' }) },
      },
      player: { position: { x: 100, y: 0.15, z: -100 }, velocity: { x: 1.4, y: 0, z: 0 }, speed: 1.4, mode: 'walk', grounded: true },
      engine: { systems: { isReady: () => false } },
    };
    await system.init(ctx);
    return { system, ctx };
  }

  it('boots, runs and disposes without WebAudio', async () => {
    const { system, ctx } = await boot(undefined);
    expect(ctx.audio.state).toBe('unavailable');
    for (let k = 0; k < 50; k++) {
      ctx.env.time += 0.001;
      system.update(0.1, ctx);
    }
    ctx.events.emit('ui:start');
    ctx.events.emit('player:step', { surface: 'setts', speed: 1.5 });
    ctx.events.emit('player:land', { speed: 6, surface: 'asphalt' });
    ctx.events.emit('player:splash', { speed: 5 });
    expect(() => system.dispose()).not.toThrow();
    vi.unstubAllGlobals();
  });

  it('unlocks on ui:start, hears the yard, steps, fires the gun, follows settings', async () => {
    const AC = withFactories(fakeContext());
    const { system, ctx } = await boot(AC);
    const A = ctx.audio;
    expect(A.state).toBe('locked');
    expect(ctx.settings.get('audio.distance')).toBe(150);
    ctx.events.emit('ui:start');
    expect(A.state).toBe('running');
    for (let k = 0; k < 40; k++) {
      ctx.env.time += 0.0005; // 1.8 s of game time a frame: crosses 12:00
      A.ac.currentTime += 0.1;
      system.update(0.1, ctx);
    }
    expect(A.ambience.place.space).toBe('yard');
    expect(A.place.reverb).toBe('yard');
    expect(A.place.muffle).toBeGreaterThan(0.9);
    expect(A.schedule.log.some((l) => l.kind === 'gun')).toBe(true);
    expect(A.body.lastStep).toBe('step.slabs'); // the stand-in steps while no controller runs
    ctx.events.emit('player:step', { surface: 'setts', speed: 1.5 });
    expect(A.body.lastStep).toBe('step.setts');
    ctx.settings.set('audio.master', 40);
    expect(A.config.master).toBeCloseTo(0.4);
    ctx.settings.set('audio.bells', 0);
    expect(A.config.groups.bells).toBe(0);
    expect(A.counters.errors).toBe(0);
    expect(A.parts).toEqual({ ambience: true, body: true, schedule: true, voices: true });
    system.dispose();
    vi.unstubAllGlobals();
    // boots the whole audio system: ~1.4 s idle, ~2.2 s with all cores busy
  }, 30000);
});
