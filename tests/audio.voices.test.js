import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Lines, REPEAT, within, seasonOf } from '../src/audio/lines.js';
import { Voices, HEAR, MOST } from '../src/audio/voices.js';
import { babble, mixOf, BEDS } from '../src/audio/murmur.js';
import { softClip } from '../src/audio/engine.js';
import { GROUPS } from '../src/audio/library.js';
import { Rng } from '../src/audio/dsp.js';
import { Events } from '../src/core/events.js';
import { LAYOUT as L, STRIDE, KIND, ARM } from '../src/sim/people/look.js';
import { ROLE } from '../src/sim/people/roles.js';

const DATA = resolve(__dirname, '../public/data');
const GENERAL = JSON.parse(readFileSync(resolve(DATA, 'sounds/voices/index.json'), 'utf8'));
const SPB = JSON.parse(readFileSync(resolve(DATA, 'spb/voices/index.json'), 'utf8'));
const book = () => new Lines().add(GENERAL).add(SPB);
const moment = (o = {}) => ({ where: new Set(['street']), near: new Set(), hour: 14, day: 170, season: 'summer', weather: new Set(), ...o });
const F = { sex: 'f', old: false };
const M = { sex: 'm', old: false };

describe('the book of lines', () => {
  it('knows seasons and hours past midnight', () => {
    expect(within(1, 22, 3)).toBe(true);
    expect(within(12, 22, 3)).toBe(false);
    expect([seasonOf(20), seasonOf(120), seasonOf(200), seasonOf(300), seasonOf(350)]).toEqual(['winter', 'spring', 'summer', 'autumn', 'winter']);
  });

  it('says a line only at its hour, season, weather and place', () => {
    const b = book();
    for (const l of b.lines) {
      const here = moment({ where: new Set(l.where), near: new Set(l.near || []), hour: l.hours ? l.hours[0] + 0.01 : 12, season: l.season ? l.season[0] : 'summer', weather: new Set(l.weather || []), day: l.days ? l.days[0][0] : 170 });
      expect(Lines.fits(l, here), l.id).toBeGreaterThan(0);
      if (l.near) expect(Lines.fits(l, { ...here, near: new Set() }), l.id).toBe(0);
      if (l.weather) expect(Lines.fits(l, { ...here, weather: new Set() }), l.id).toBe(0);
      if (!l.where.has('any')) expect(Lines.fits(l, { ...here, where: new Set(['nowhere']) }), l.id).toBe(0);
    }
  });

  it('gives every person a voice of the right sex and age', () => {
    const line = { who: [{ sex: 'f', old: false }, { sex: 'm', old: true }], to: null };
    expect(Lines.cast(line, [{ sex: 'm', old: true }, F])).toEqual([1, 0]);
    expect(Lines.cast(line, [M, F])).toBe(null);
    expect(Lines.cast(line, [F])).toBe(null);
    // a child that calls its mother needs her there
    const child = { who: [{ sex: 'c', old: false }], to: 'f' };
    expect(Lines.cast(child, [{ sex: 'c', old: false }, M])).toBe(null);
    expect(Lines.cast(child, [M, { sex: 'c', old: false }, F])).toEqual([1]);
  });

  it('does not repeat a line for minutes, and has enough of them for the Nevsky', () => {
    const b = book();
    const rng = new Rng(5);
    const said = new Set();
    for (const people of [[F, M], [F, F], [M, M]]) {
      for (let k = 0; k < 6; k++) {
        const p = b.choose({ kinds: ['talk'], people, here: moment({ near: new Set(['nevsky']) }), now: k, rng });
        if (!p) break;
        expect(said.has(p.line.id)).toBe(false);
        said.add(p.line.id);
        b.used(p.line, k);
      }
    }
    expect(said.size).toBeGreaterThan(9);
    const l = b.lines[0];
    b.used(l, 100);
    expect(b.choose({ role: l.role, here: moment({ where: new Set(l.where) }), now: 100 + REPEAT - 1, rng, filter: (x) => x === l, people: null })).toBe(null);
  });

  it('keeps the talk of strangers from people who came together', () => {
    const b = book();
    const l = b.lines.find((x) => x.pair === 'strangers' && x.role === 'passer');
    expect(l).toBeTruthy();
    const q = { people: l.who.map((w) => ({ ...w })), now: 0, rng: new Rng(1), filter: (x) => x === l, here: moment({ where: new Set(l.where), near: new Set(l.near || []), hour: l.hours ? l.hours[0] : 12, season: l.season ? l.season[0] : 'summer', weather: new Set(l.weather || []) }) };
    expect(b.choose({ ...q, strangers: false })).toBe(null);
    expect(b.choose(q).line).toBe(l);
  });
});

/* ---------------------------------------------------------------------------------- the people who speak */

function crowdOf(list) {
  const cap = 64;
  const C = { cap, mode: new Uint8Array(cap), kind: new Uint8Array(cap), role: new Uint8Array(cap), why: new Uint8Array(cap), arms: new Uint8Array(cap), gen: new Uint16Array(cap), leaderGen: new Uint16Array(cap), leader: new Int32Array(cap).fill(-1), x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap), v: new Float32Array(cap), yaw: new Float32Array(cap), rec: new Float32Array(cap * STRIDE), scenes: null };
  list.forEach((p, i) => {
    C.mode[i] = 1;
    C.v[i] = p.v ?? 1.2;
    C.kind[i] = p.kind ?? KIND.RESIDENT;
    C.role[i] = p.role ?? 0;
    C.arms[i] = p.arms ?? 0;
    C.x[i] = p.x;
    C.z[i] = p.z;
    C.leader[i] = p.leader ?? -1;
    C.rec[i * STRIDE + L.FEM] = p.sex === 'f' ? 1 : 0;
    C.rec[i * STRIDE + L.H] = 1.7;
    C.rec[i * STRIDE + L.SEED] = 0.5;
  });
  C.near = (x, z, r, out) => {
    let n = 0;
    for (let i = 0; i < cap; i++) if (C.mode[i] && Math.hypot(C.x[i] - x, C.z[i] - z) <= r) out[n++] = i;
    return n;
  };
  return C;
}

function stage(list, o = {}) {
  const plays = [];
  const wanted = new Set();
  const E = {
    running: true,
    ac: { currentTime: 0 },
    config: { groups: { speech: 1 } },
    place: { muffle: 0 },
    active: [],
    samples: { want: (id) => (wanted.add(id), true), get: () => ({ state: 'ready' }), files: new Map(), has: () => true },
    record() {},
    define() {},
    alias() {},
    has: () => true,
    balance: () => 1,
    duck: (db) => (E.ducked = db),
    loopOn: () => ({ gain: 0, setGain(g) { this.gain = g; }, set() {}, stop() {} }),
    playAt(def, pos, q) {
      const h = { def, pos, q, stopped: false, stop() { this.stopped = true; } };
      plays.push(h);
      return h;
    },
  };
  const events = new Events();
  const crowd = crowdOf(list);
  const ctx = { events, env: { time: 14, dayOfYear: 170, sunAltitude: 0.8, rain: 0, snow: 0, windSpeed: 2, cloudCover: 0.2 }, city: { tileSize: 250, landmarks: [], toWorld: () => ({ x: 1e6, y: 0, z: 1e6 }) }, world: { pedestrians: { crowd }, ...o.world } };
  const ambience = { altitude: 0, acoustic: new Map(), place: { known: true, space: 'street', roadDist: 5, green: 0, water: 500 }, spots: { on: [] } };
  const V = new Voices({ engine: E, ctx, ambience }).add(GENERAL).add(SPB);
  const ear = { x: 0, y: 1.7, z: 0 };
  const run = (sec, each) => {
    for (let t = 0; t < sec; t += 0.05) {
      E.ac.currentTime += 0.05;
      if (each) each();
      V.update(0.05, ear, ear);
    }
  };
  const lines = () => plays.filter((p) => p.def.file && V.book.get(p.def.file));
  return { V, E, crowd, plays, wanted, ear, run, events, ctx, ambience, lines };
}

/** `n` pairs, a man and a woman side by side, `d` metres off, standing round the listener. */
const pairs = (n, d) => Array.from({ length: n }, (_, k) => k).flatMap((k) => {
  const a = (k * 2 * Math.PI) / n;
  const x = Math.sin(a) * d;
  const z = Math.cos(a) * d;
  return [{ x, z, sex: 'f' }, { x: x + 0.7, z, sex: 'm', leader: 2 * k }];
});

describe('voices of the street', () => {
  it('has a group of its own', () => expect(GROUPS).toContain('speech'));

  it('lets a pair talk in turns, each from the mouth of its person', () => {
    const s = stage(pairs(1, 5));
    s.run(60);
    const all = s.lines();
    expect(all.length).toBeGreaterThan(1);
    const talk = s.V.book.get(all[0].def.file);
    const of = all.filter((p) => p.def.file === talk.id);
    expect(of.length).toBe(talk.turns.length);
    of.forEach((p, k) => {
      const who = talk.who[talk.turns[k].who];
      const i = who.sex === 'f' ? 0 : 1;
      expect(p.pos().x).toBeCloseTo(s.crowd.x[i], 3);
      expect(p.pos().y).toBeCloseTo(0.92 * 1.7, 1);
      if (k) expect(p.q.when).toBeGreaterThanOrEqual(of[k - 1].q.when);
      // the pieces of the recording do not overlap
      if (k) expect(p.q.part[0]).toBeGreaterThanOrEqual(of[k - 1].q.part[0] + of[k - 1].q.part[1] - 1e-6);
    });
  });

  it('is silent where nobody is near, and for people beyond hearing', () => {
    const far = stage(pairs(3, HEAR + 5));
    far.run(40);
    expect(far.lines()).toEqual([]);
    const none = stage([]);
    none.run(20);
    expect(none.lines()).toEqual([]);
  });

  it('never has more than three talks at once, nor a line twice within minutes', () => {
    const s = stage(pairs(14, 6));
    let most = 0;
    s.run(300, () => (most = Math.max(most, s.V.talks.length)));
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(MOST);
    const first = new Map();
    for (const p of s.lines()) {
      const at = first.get(p.def.file);
      if (at === undefined) first.set(p.def.file, p.q.when);
      else expect(p.q.when - at).toBeLessThan(30); // another turn of the same talk
    }
    expect(first.size).toBeGreaterThan(8);
    // there are pauses between the talks too
    expect(s.E.ducked).toBeDefined();
  });

  it('gives a phone talk to one with a phone at the ear', () => {
    const s = stage([{ x: 3, z: 3, sex: 'm', arms: ARM.EAR }]);
    s.run(60);
    const said = s.lines().map((p) => s.V.book.get(p.def.file));
    expect(said.length).toBeGreaterThan(0);
    for (const l of said) {
      expect(l.kind).toBe('phone');
      expect(l.who[0].sex).toBe('m');
    }
  });

  it('breaks off when the person is gone', () => {
    const s = stage(pairs(1, 4));
    s.run(40, () => s.V.talks.length && s.lines().length && (s.crowd.mode[0] = 0));
    expect(s.V.counters.cut).toBe(1);
    expect(s.V.talks.length).toBe(0);
  });

  it('is off with the setting: nothing is asked for, nothing plays', () => {
    const s = stage(pairs(4, 5));
    s.E.config.groups.speech = 0;
    s.run(60);
    expect(s.plays).toEqual([]);
    expect(s.wanted.size).toBe(0);
    s.E.config.groups.speech = 1;
    s.run(60);
    expect(s.lines().length).toBeGreaterThan(0);
    s.E.config.groups.speech = 0;
    s.run(0.1);
    expect(s.V.talks.length).toBe(0);
  });

  it('stops with a jump to another place', () => {
    const s = stage(pairs(1, 4));
    s.run(60, () => s.lines().length && !s.jumped && ((s.jumped = true), s.events.emit('player:teleport', {})));
    expect(s.jumped).toBe(true);
    expect(s.lines()[0].stopped).toBe(true);
  });

  it('hears the guide of a passing boat, from the boat, by its loudspeaker', () => {
    // (a few metres before a bridge: he asks to stay seated)
    const lane = { crossings: [{ s0: 120, s1: 130 }], ahead: (a, b) => b - a, wrap: (s) => s, at: (s, d, out) => Object.assign(out, { x: 20, z: 5 }) };
    const boat = { t: { id: 'fontanka', seats: 64, canal: true }, mode: 0, v: 2, x: 20, y: -2.6, z: 5, s: 100, lane, dead: false };
    const s = stage([], { world: { boats: { ready: true, sim: { boats: [boat] }, landings: [], riding: null } } });
    s.run(60);
    const said = s.lines();
    expect(said.length).toBeGreaterThan(0);
    const sexes = new Set();
    for (const p of said) {
      const l = s.V.book.get(p.def.file);
      expect([l.role, l.fx]).toEqual(['guide', 'amp']);
      expect(p.pos().x).toBe(20);
      sexes.add(l.who[0].sex);
    }
    expect(sexes.size).toBe(1);
    // a launch without a guide says nothing
    const t = stage([], { world: { boats: { ready: true, sim: { boats: [{ ...boat, t: { id: 'launch', seats: 8 } }] }, landings: [], riding: null } } });
    t.run(60);
    expect(t.lines()).toEqual([]);
  });

  it('lets a barker call from his place, and with a megaphone when he holds it up', () => {
    const s = stage([{ x: 8, z: 4, v: 0, sex: 'm', role: ROLE.BARKER, arms: ARM.PHOTO }]);
    s.run(60);
    const said = s.lines().map((p) => s.V.book.get(p.def.file));
    expect(said.length).toBeGreaterThan(0);
    for (const l of said) expect([l.role, l.who[0].sex]).toEqual(['barker', 'm']);
  });

  it('announces the stop, the doors and the next stop in the tram one rides', () => {
    const names = Object.keys(SPB.stops);
    const v = { cx: 2, cy: 0, cz: 0, v: 8, state: 0, stood: 0, dwell: 14, door: 0, stopK: 0, servedK: -1, stopAt: 200, runS: 100, run: 0, route: { stop0: 0, stopCount: 2 } };
    const s = stage([], { world: { transit: { vehicles: [v], riding: v, service: { sim: { transit: { stopNameOf: (k) => names[k], stopRun: [0, 0] } } } } } });
    const files = () => s.plays.map((p) => p.def.file).filter((f) => /^(say-pa|stop)-/.test(f) && !/^say-pa-(rules|hold|ticket)/.test(f));
    s.run(1);
    v.runS = 180;
    s.run(8);
    expect(files()).toEqual(['say-pa-stop', SPB.stops[names[0]]]);
    v.state = 1;
    v.v = 0;
    v.door = 1;
    v.runS = 200;
    s.run(18, () => (v.stood += 0.05));
    expect(files().slice(2)).toEqual(['say-pa-doors', 'say-pa-next', SPB.stops[names[1]]]);
  });
});

describe('the crowd and the mix', () => {
  it('babbles louder with more people, never beyond life.md', () => {
    expect(babble(1)).toBe(-Infinity);
    let last = -Infinity;
    for (const P of [3, 6, 12, 40, 150, 1000]) {
      expect(babble(P)).toBeGreaterThanOrEqual(last);
      last = babble(P);
      expect(mixOf(P).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    }
    expect(last).toBeLessThanOrEqual(68);
    expect(BEDS.length).toBe(4);
  });

  it('rounds the peaks off below full scale', () => {
    const c = softClip();
    expect(Math.max(...c)).toBeLessThanOrEqual(0.981);
    expect(Math.min(...c)).toBeGreaterThanOrEqual(-0.981);
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThanOrEqual(c[i - 1]);
    expect(c[1024]).toBeCloseTo(0, 6);
    expect(c[Math.round(1024 * 1.5)]).toBeCloseTo(0.5, 3);
  });
});
