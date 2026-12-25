import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { AudioEngine } from '../src/audio/engine.js';
import { createServer } from 'node:http';
import { SampleBank, fetchBytes } from '../src/audio/samples.js';
import { RECORDED, gearbox } from '../src/audio/recordings.js';
import { LIBRARY, GROUPS } from '../src/audio/library.js';
import { summarize, wallAhead } from '../src/audio/place.js';
import { Spots, KINDS } from '../src/audio/spots.js';
import { WALK } from '../src/sim/nav/const.js';

const ROOT = resolve(__dirname, '..');
const DIR = resolve(ROOT, 'public/data/sounds');
const INDEX = JSON.parse(readFileSync(resolve(DIR, 'index.json'), 'utf8'));
const VOICES = JSON.parse(readFileSync(resolve(DIR, 'voices/index.json'), 'utf8'));
const SOURCES = JSON.parse(readFileSync(resolve(ROOT, 'scripts/sounds/sources.json'), 'utf8'));

/* ---------------------------------------------------------------------------------- a small WebAudio */

class Param {
  constructor(v) {
    this.value = v;
  }
}
for (const m of ['setValueAtTime', 'setTargetAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) {
  Param.prototype[m] = function (v) {
    this.value = v;
    return this;
  };
}
for (const m of ['cancelScheduledValues', 'cancelAndHoldAtTime', 'setValueCurveAtTime']) {
  Param.prototype[m] = function () {
    return this;
  };
}

class Node {
  constructor(ac, kind) {
    this.kind = kind;
    this.outs = new Set();
    for (const [k, v] of Object.entries({ gain: 1, frequency: 350, Q: 1, detune: 0, playbackRate: 1, pan: 0, offset: 1, threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 })) this[k] = new Param(v);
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
  start(...a) {
    this.started = a;
  }
  stop() {
    this.stopped = true;
  }
}

const pcm = (ch, length, sr) => {
  const data = Array.from({ length: ch }, () => new Float32Array(length));
  return { numberOfChannels: ch, length, sampleRate: sr, duration: length / sr, getChannelData: (c) => data[c], copyToChannel: (a, c) => data[c].set(a.subarray(0, length)) };
};

class Context {
  constructor() {
    this.nodes = [];
    this.state = 'suspended';
    this.currentTime = 0;
    this.sampleRate = 48000;
    this.destination = new Node(this, 'destination');
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
  createBuffer(ch, length, sr) {
    return pcm(ch, length, sr);
  }
}
for (const m of ['Gain', 'BiquadFilter', 'StereoPanner', 'DynamicsCompressor', 'Convolver', 'BufferSource', 'Oscillator', 'ConstantSource']) {
  Context.prototype[`create${m}`] = function () {
    return new Node(this, m);
  };
}

const camera = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.7, 0, 1] } };
const settle = async () => {
  for (let k = 0; k < 12; k++) await Promise.resolve();
};

/** A bank over the real index whose files are silence of the right length; `held` files wait for `release()`. */
function bank(o = {}) {
  const asked = [];
  let release = () => {};
  const gate = o.hold ? new Promise((done) => (release = done)) : null;
  const b = new SampleBank({
    fetch: async (url) => {
      const id = url.split('/').pop().replace('.mp3', '');
      asked.push(id);
      if (gate) await gate;
      if (o.fail) throw new Error('404');
      return id;
    },
    decode: async (id) => pcm(1, Math.ceil(INDEX.files[id].dur * 100), 100),
    limit: o.limit,
    parallel: o.parallel,
  });
  if (!o.empty) b.add(INDEX, 'http://x/sounds/');
  if (!o.shut) b.open();
  return { b, asked, release };
}

function engine(samples) {
  const e = new AudioEngine({ AudioContext: Context, OfflineAudioContext: null, samples });
  e.unlock();
  step(e, 0.016);
  return e;
}
function step(e, dt, env = {}) {
  e.ac.currentTime += dt;
  e.update(dt, camera, { night: 0, time: 12, dayOfYear: 150, ...env });
}
const sources = (e) => e.ac.nodes.filter((n) => n.kind === 'BufferSource' && n.started && !n.stopped);
const isTape = (n) => n.buffer && n.buffer.sampleRate === 100;

/* ----------------------------------------------------------------------------------------- the files */

describe('sounds of a yard', () => {
  it('are not shut out by the walls that shut out the street', () => {
    for (const n of ['window.piano', 'window.radio']) expect(RECORDED[n].street, n).toBeFalsy();
    expect(LIBRARY.wind.street).toBe(true);
  });
});

describe('recordings on disk', () => {
  const files = Object.entries(INDEX.files);

  it('are all there, no more and no less, and small enough', () => {
    const names = readdirSync(DIR).filter((f) => f.endsWith('.mp3')).sort();
    expect(names).toEqual(files.map(([, f]) => f.f).sort());
    let sum = 0;
    for (const [id, f] of files) {
      const bytes = statSync(resolve(DIR, f.f)).size;
      expect(bytes, id).toBe(f.bytes);
      sum += bytes;
    }
    expect(sum).toBeLessThan(9e6);
    // with the voices, those of every city
    const all = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).reduce((n, e) => n + (e.isFile() ? statSync(resolve(e.parentPath, e.name)).size : 0), 0) : 0);
    const data = resolve(ROOT, 'public/data');
    expect(all(DIR) + readdirSync(data).reduce((n, city) => n + all(resolve(data, city, 'voices')) * (city === 'sounds' ? 0 : 1), 0)).toBeLessThan(15e6);
  });

  it('have variants inside the file and loops with room for the delay of a decoder', () => {
    for (const [id, f] of files) {
      let end = 0;
      for (const [at, len] of f.cuts) {
        expect(at, id).toBeGreaterThanOrEqual(end);
        expect(len, id).toBeGreaterThan(0.05);
        end = at + len;
        if (f.loop) expect(at, id).toBeGreaterThan(0.05);
      }
      expect(end, id).toBeLessThanOrEqual(f.dur + (f.loop ? -0.05 : 0.01));
      expect(Math.abs(f.gain), id).toBeLessThan(20);
    }
  });

  it('come from recordings that are free of any condition, each with author and page, and are listed in the docs', () => {
    const doc = readFileSync(resolve(ROOT, 'docs/sounds.md'), 'utf8');
    const used = new Set();
    for (const [id, f] of files) {
      expect(f.src.length, id).toBeGreaterThan(0);
      expect(doc, id).toContain(`\`${f.f}\``);
      for (const s of f.src) {
        used.add(s);
        const o = SOURCES[s];
        expect(o, `${id}: ${s}`).toBeTruthy();
        expect(o.licence, s).toMatch(/^(CC0|Public Domain)/);
        expect(o.author, s).toBeTruthy();
        expect(o.author, s).not.toMatch(/@/);
        expect(o.page, s).toMatch(/^https:\/\//);
        expect(o.sha256, s).toMatch(/^[0-9a-f]{64}$/);
        expect(doc, s).toContain(s);
      }
    }
    expect(Object.keys(SOURCES).filter((s) => !used.has(s))).toEqual([]);
  });

  it('are what the table asks for, and every file is used', () => {
    const asked = new Set();
    for (const [name, r] of Object.entries(RECORDED)) {
      for (const id of r.files || [r.file]) {
        expect(INDEX.files[id] || VOICES.files[id], `${name}: ${id}`).toBeTruthy();
        asked.add(id);
      }
      const was = LIBRARY[name];
      if (!was) {
        expect(GROUPS, name).toContain(r.group);
        expect(r.level, name).toBeGreaterThan(30);
        expect(r.ref, name).toBeGreaterThan(0);
      }
      const loop = r.loop ?? (was && was.loop);
      if (r.file) expect(!!(INDEX.files[r.file] || VOICES.files[r.file]).loop, name).toBe(!!loop);
    }
    expect(Object.keys(INDEX.files).filter((id) => !asked.has(id))).toEqual([]);
  });

  it('give the sounds heard most several variants', () => {
    for (const id of ['gull-call', 'step-asphalt', 'step-slabs', 'step-setts', 'pigeon-coo', 'sparrows', 'crow', 'car-pass', 'dog']) expect(INDEX.files[id].cuts.length, id).toBeGreaterThanOrEqual(5);
  });
});

/* ------------------------------------------------------------------------------------------ the bank */

describe('SampleBank', () => {
  it('fetches nothing before it is opened, then the loudest first and few at a time', async () => {
    const { b, asked, release } = bank({ shut: true, hold: true, parallel: 1 });
    b.want('crow', 1);
    b.want('dog', 9);
    b.want('cat', 4);
    await settle();
    expect(asked).toEqual([]);
    b.open();
    expect(asked).toEqual(['dog']);
    release();
    for (let k = 0; k < 5; k++) await settle();
    expect(asked).toEqual(['dog', 'cat', 'crow']);
    expect(b.state('crow')).toBe('ready');
    expect(b.get('crow').cuts.length).toBe(b.variants('crow'));
  });

  it('keeps the decoded sound under its limit and forgets what was not heard for the longest time', async () => {
    const size = (id) => Math.ceil(INDEX.files[id].dur * 100) * 4;
    const { b } = bank({ limit: size('crow') + size('dog') + size('cat') });
    let t = 0;
    for (const id of ['crow', 'dog', 'cat']) {
      b.update((t += 10));
      b.want(id);
      await settle();
    }
    b.update((t += 10));
    b.touch('crow');
    b.want('drip');
    await settle();
    expect(b.state('drip')).toBe('ready');
    expect(b.state('dog')).toBe('idle');
    expect(b.state('crow')).toBe('ready');
    expect(b.bytes).toBeLessThanOrEqual(b.limit);
    expect(b.stats().evicted).toBe(1);
    // and it can come back
    b.want('dog');
    await settle();
    expect(b.state('dog')).toBe('ready');
  });

  it('does not forget what sounds right now, up to half as much again', async () => {
    const size = (id) => Math.ceil(INDEX.files[id].dur * 100) * 4;
    const { b } = bank({ limit: size('crow') + size('dog') });
    b.update(1);
    for (const id of ['crow', 'dog', 'drip']) {
      b.want(id);
      await settle();
    }
    expect(b.stats().evicted).toBe(0);
    b.update(20);
    b.touch('dog');
    b.touch('drip');
    b.want('cat');
    await settle();
    expect(b.state('crow')).toBe('idle');
    expect(b.bytes).toBeLessThanOrEqual(b.limit * 1.5);
  });

  it('fails quietly, tries again later, and gives up', async () => {
    const { b, asked } = bank({ fail: true });
    for (let t = 0; t < 300; t += 10) {
      b.update(t);
      b.want('crow');
      await settle();
    }
    expect(b.state('crow')).toBe('failed');
    expect(asked.length).toBe(3);
    expect(b.want('no-such-file')).toBe(false);
    expect(b.state('no-such-file')).toBe('none');
  });
});

/* ---------------------------------------------------------------------------------------- the engine */

describe('a file over the net', () => {
  it('arrives whole, however slowly, and is given up when the server falls silent', async () => {
    const server = createServer((q, r) => {
      if (q.url === '/gone') return r.writeHead(404).end();
      r.writeHead(200);
      r.write('abc');
      if (q.url === '/slow') [80, 160, 240].forEach((ms, i) => setTimeout(() => (i < 2 ? r.write('def') : r.end('g')), ms));
      return r;
    });
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    const at = `http://127.0.0.1:${server.address().port}`;
    try {
      expect(new TextDecoder().decode(await fetchBytes(`${at}/slow`, 0.15))).toBe('abcdefdefg');
      await expect(fetchBytes(`${at}/hangs`, 0.15)).rejects.toThrow();
      await expect(fetchBytes(`${at}/gone`, 0.15)).rejects.toThrow('404');
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
});

describe('recordings in the engine', () => {
  it('plays the recording once it is there, and does not come back to a variant at once', async () => {
    const { b } = bank();
    const e = engine(b);
    b.want('gull-call');
    await settle();
    const starts = [];
    for (let k = 0; k < 40; k++) {
      const before = new Set(sources(e));
      e.playAt('gull.call', { x: 5, y: 2, z: 0 });
      const now = sources(e).filter((n) => !before.has(n));
      expect(now.length).toBe(1);
      expect(isTape(now[0])).toBe(true);
      starts.push(now[0].started[1]);
      step(e, 9);
    }
    // nor any of the last half of them
    for (let k = 1; k < starts.length; k++) expect(starts.slice(Math.max(0, k - 9), k)).not.toContain(starts[k]);
    expect(new Set(starts).size).toBe(18);
    expect(e.errors).toBeFalsy();
  });

  it('keeps group, distance and loudness of the library', () => {
    const e = engine(bank().b);
    for (const [name, r] of Object.entries(RECORDED)) {
      const def = e.library.get(name);
      expect(def.kind, name).toBe('sample');
      const was = LIBRARY[name];
      if (!was) continue;
      expect(def.synth, name).toBeTruthy();
      expect(def.level, name).toBe(r.level ?? was.level);
      expect(def.group, name).toBe(r.group ?? was.group);
      expect(!!def.loop, name).toBe(!!was.loop);
      expect(def.ref, name).toBe(r.ref ?? was.ref);
    }
  });

  it('plays the synthesised sound when there is no file, and says a sound without one is not there', async () => {
    const failing = engine(bank({ fail: true }).b);
    failing.playAt('crow.caw', { x: 3, y: 2, z: 0 });
    await settle();
    step(failing, 0.1);
    expect(sources(failing).some(isTape)).toBe(false);
    failing.playAt('crow.caw', { x: 3, y: 2, z: 0 });
    expect(sources(failing).length).toBeGreaterThan(0);
    const none = engine(bank({ empty: true }).b);
    expect(none.has('busker.sax')).toBe(false);
    expect(none.has('gull.call')).toBe(true);
    none.playAt('gull.call', { x: 3, y: 2, z: 0 });
    expect(sources(none).length).toBeGreaterThan(0);
    const without = engine(null);
    expect(without.has('busker.sax')).toBe(false);
    expect(engine(bank().b).has('busker.sax')).toBe(true);
  });

  it('puts the recording in the place of a stand-in that already plays', async () => {
    const { b, release } = bank({ hold: true });
    const e = engine(b);
    e.loopOn('amb.traffic', null, { gain: 1 });
    // patience runs out: the synthesis stands in
    for (let k = 0; k < 40; k++) step(e, 0.25);
    expect(sources(e).length).toBeGreaterThan(0);
    expect(sources(e).some(isTape)).toBe(false);
    release();
    await settle();
    for (let k = 0; k < 12; k++) step(e, 0.25);
    expect(sources(e).filter(isTape).length).toBe(2); // left and right
  });

  it('lays the recording over a sound that another system defines later', () => {
    const e = engine(bank().b);
    e.define('bike.bell', () => null, { group: 'traffic', level: 70, ref: 3 });
    const d = e.library.get('bike.bell');
    expect(d.kind).toBe('sample');
    expect(d.synth.level).toBe(70);
    e.define('scooter.motor', () => null, { group: 'traffic' });
    expect(e.library.get('scooter.motor').kind).toBe('live');
  });

  it('takes a second index: speech and other cities', async () => {
    const b = new SampleBank({ fetch: async () => 'x', decode: async () => pcm(1, 1000, 100) });
    b.open();
    const e = engine(b);
    b.add({ files: { hello: { f: 'hello.mp3', cuts: [[0, 1]], gain: 0 } } }, 'http://x/spb/voices/');
    e.record('voice.hello', { file: 'hello', group: 'ambience', level: 60, ref: 1 });
    expect(e.has('voice.hello')).toBe(true);
    e.playAt('voice.hello', { x: 1, y: 1, z: 0 });
    await settle();
    step(e, 0.1);
    expect(sources(e).filter(isTape).length).toBe(1);
  });

  it('maps speed to the loops of engines, trams and wind', async () => {
    const { b } = bank({ parallel: 8 });
    const e = engine(b);
    for (const id of ['car-roll', 'car-idle', 'tram-roll', 'wind', 'boat-engine', 'bus-idle', 'leaves', 'far-traffic', 'siren', 'tram-squeal', 'car-wet', 'boat-ship']) b.want(id);
    for (let k = 0; k < 4; k++) await settle();
    const make = (name, o = {}) => {
      const def = e.library.get(name);
      const first = e.ac.nodes.length;
      const inst = def.create(e.ac, e.ac.destination, { when: 0, ...o }, e._kitFor(e.ac));
      const nodes = e.ac.nodes.slice(first);
      return { inst, tapes: nodes.filter(isTape), nodes };
    };
    const level = (n) => {
      // the gains on the way from a player to the output
      let g = 1;
      for (let at = n; at && at.kind !== 'destination'; at = [...at.outs][0]) if (at.kind === 'Gain') g *= at.gain.value;
      return g;
    };
    const engineOf = make('car.engine', { rate: 0.6 });
    const rolling = engineOf.tapes.find((n) => n.buffer.length === Math.ceil(INDEX.files['car-roll'].dur * 100));
    const idling = engineOf.tapes.find((n) => n !== rolling);
    expect(level(rolling)).toBeLessThan(0.01);
    expect(level(idling)).toBeGreaterThan(0.3);
    const still = idling.playbackRate.value;
    engineOf.inst.setRate(0.6 + 12 / 12, 1);
    expect(level(rolling)).toBeGreaterThan(level(idling));
    expect(idling.playbackRate.value).toBeGreaterThan(still);

    const tram = make('tram.rumble', { speed: 0 });
    const quiet = level(tram.tapes[0]);
    const slow = tram.tapes[0].playbackRate.value;
    tram.inst.set('speed', 12, 1);
    expect(level(tram.tapes[0])).toBeGreaterThan(8 * quiet);
    expect(tram.tapes[0].playbackRate.value).toBeGreaterThan(slow);

    const trees = make('amb.leaves', { speed: 2 });
    const [breeze, storm] = [level(trees.tapes[0]), level(trees.tapes[2])];
    trees.inst.set('speed', 15, 1);
    expect(breeze).toBeGreaterThan(storm);
    expect(level(trees.tapes[2])).toBeGreaterThan(level(trees.tapes[0]));

    for (const name of ['wind', 'boat.engine', 'boat.cargo', 'bus.diesel', 'trolleybus.whine', 'amb.city', 'amb.night', 'traffic.siren', 'siren', 'tram.squeal', 'car.tyres', 'car.wet']) {
      const m = make(name, { rate: 1 });
      expect(m.tapes.length, name).toBeGreaterThan(0);
      for (const r of [0, 0.5, 1, 1.4, 3]) {
        m.inst.setRate(r, 1);
        if (m.inst.set) m.inst.set('speed', r * 10, 1);
        for (const n of m.tapes) {
          expect(n.playbackRate.value, name).toBeGreaterThan(0.3);
          expect(n.playbackRate.value, name).toBeLessThan(2.2);
          expect(Number.isFinite(level(n)), name).toBe(true);
        }
      }
      m.inst.stop(2);
    }
  });

  it('shifts gears: the engine speeds up, falls back at a change, and does not hunt', () => {
    const box = gearbox([4, 8, 13], 1.25, 1.75);
    expect(box(0)).toBe(1);
    expect(box(3.9)).toBeGreaterThan(1.7);
    expect(box(4.1)).toBeLessThan(1.6);
    let falls = 0;
    let last = 0;
    for (let v = 0; v < 25; v += 0.1) {
      const r = box(v);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(1.75);
      if (r < last - 0.05) falls++;
      last = r;
    }
    expect(falls).toBeLessThanOrEqual(3);
    // held at the point of the change
    box(8.05);
    const high = box(7.9);
    box(8.05);
    expect(Math.abs(box(7.9) - high)).toBeLessThan(0.01);
  });
});

/* ----------------------------------------------------------------------------------- things that sound */

describe('spots', () => {
  const T = 250;
  const tile = summarize(
    {
      i: 0,
      j: 0,
      buildings: [{ p: [[10000, 10000, 12000, 10000, 12000, 12000, 10000, 12000]] }],
      areas: [{ k: 'playground', p: [[2000, 2000, 4000, 2000, 4000, 4000, 2000, 4000]] }],
      props: [
        { k: 'crossing', x: 5000, y: 5000, d: 90, sg: 1 },
        { k: 'crossing', x: 6000, y: 5000, d: 90 },
        { k: 'subway', x: 20000, y: 20000, n: 'x' },
        { k: 'flagpole', x: 5000, y: 6000 },
      ],
    },
    T,
  );
  const tiles = new Map([['0_0', tile]]);

  it('come from the tile and a wall is found in its direction', () => {
    expect(tile.spots.map((s) => s.k).sort()).toEqual(['crossing', 'flagpole', 'playground', 'subway']);
    expect(tile.spots.find((s) => s.k === 'playground')).toMatchObject({ x: 30, z: -30 });
    const d = wallAhead(tiles, T, 80, -110, Math.PI / 2, 40);
    expect(d).toBeGreaterThanOrEqual(18);
    expect(d).toBeLessThanOrEqual(24);
    expect(wallAhead(tiles, T, 80, -110, -Math.PI / 2, 40)).toBe(Infinity);
  });

  it('tick while people may walk, and only where the things are', () => {
    const e = engine(bank().b);
    const S = new Spots(e);
    let state = WALK.GO;
    const nav = { signals: { crossingAt: () => 7, pedestrian: () => state } };
    const c = { env: { time: 14, windSpeed: 10, rain: 0 }, day: 180, sunUp: true, act: { people: 1, cars: 1 }, nav };
    S.update(tiles, { x: 50, z: -45 }, c, 1);
    const on = Object.fromEntries(S.on.map((o) => [o.kind, o.h]));
    expect(Object.keys(on).sort()).toEqual(['crossing', 'flagpole', 'playground']);
    expect(on.crossing.gain ?? on.crossing.o.gain).toBeTruthy();
    state = WALK.STOP;
    S.update(tiles, { x: 50, z: -45 }, c, 1);
    expect(KINDS.crossing.gain(S.on.find((o) => o.kind === 'crossing').s, c)).toBe(0);
    c.env.time = 23.5;
    expect(KINDS.playground.gain({}, c)).toBe(0);
    c.env.time = 3;
    expect(KINDS.subway.gain({}, c)).toBe(0);
    S.update(tiles, { x: 900, z: -900 }, c, 1);
    expect(S.on.length).toBe(0);
    S.dispose();
  });

  it('nothing sounds without the simulation of the lights', () => {
    expect(KINDS.crossing.gain({ x: 0, z: 0, d: 0 }, { env: { time: 12 } })).toBe(0);
  });
});
