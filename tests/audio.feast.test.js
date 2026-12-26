import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FeastSounds, toMidnight, CALLS } from '../src/audio/feast.js';
import { LIBRARY } from '../src/audio/library.js';
import { Rng } from '../src/core/rng.js';
import { FOOD, GOODS } from '../src/cities/spb/festive.js';

const index = JSON.parse(readFileSync(new URL('../public/data/sounds/voices/index.json', import.meta.url), 'utf8'));

/** Just enough of `Voices` round the class. */
function rig({ time = 18, day = 363, scale = 1, places = [], fireworks = null, people = 30, locked = false } = {}) {
  const loops = new Map();
  const shots = [];
  const env = { time, dayOfYear: day, timeScale: scale, clockLocked: locked };
  const v = {
    now: 100,
    people,
    talks: [],
    _ids: [],
    rng: new Rng(5),
    book: { files: new Map([['countdown', {}]]) },
    murmur: { _shot: (id, pos, o) => shots.push([id, pos, o]) },
    _here: { where: new Set(['street']), day, hour: time },
    engine: {
      samples: { want: () => {} },
      playAt: () => {},
      loopOn: (name, pos) => {
        const h = { pos, setPosition: (p) => (h.pos = p), stop: () => loops.delete(name) };
        loops.set(name, h);
        return h;
      },
    },
    ctx: { env, world: { festive: { active: true, fairOpen: true, places: () => places }, fireworks } },
  };
  return { v, env, loops, shots, S: new FeastSounds(v) };
}
const EAR = { x: 0, y: 1.7, z: 0 };
const TREE = { kind: 'tree', height: 30, x: 20, y: 0, z: 30 };

describe('the clock of the last evening', () => {
  it('counts to midnight on the wall, over the end of the year', () => {
    expect(toMidnight({ time: 24 - 10 / 3600, dayOfYear: 365, timeScale: 1 })).toBeCloseTo(10, 6);
    expect(toMidnight({ time: 23, dayOfYear: 365, timeScale: 60 })).toBeCloseTo(60, 6);
    expect(toMidnight({ time: 0.005, dayOfYear: 1, timeScale: 1 })).toBeCloseTo(-18, 6);
    expect(toMidnight({ time: 23.9, dayOfYear: 200, timeScale: 1 })).toBeNaN();
    expect(toMidnight({ time: 3, dayOfYear: 1, timeScale: 1 })).toBeNaN();
  });
  it('the crowd at the tree counts once, in time with the clock', () => {
    const { S, env, shots } = rig({ time: 24 - 12 / 3600, day: 365, places: [TREE] });
    S.tag(new Set(), EAR);
    S.update(0.25, EAR, null);
    expect(shots).toHaveLength(0);
    env.time = 24 - 10.2 / 3600;
    S.update(0.25, EAR, null);
    S.update(0.25, EAR, null);
    expect(shots).toHaveLength(1);
    expect(shots[0][0]).toBe('countdown');
    expect(shots[0][2].delay).toBeCloseTo(0.2, 3);
    expect(shots[0][2].part[0]).toBeCloseTo(0, 6);
  });
  it('who comes late hears the rest of it; a still picture and an empty street hear nothing', () => {
    const late = rig({ time: 24 - 6 / 3600, day: 365, places: [TREE] });
    late.S.tag(new Set(), EAR);
    late.S.update(0.25, EAR, null);
    expect(late.shots[0][2].part[0]).toBeCloseTo(4, 3);
    const still = rig({ time: 24 - 6 / 3600, day: 365, places: [TREE], locked: true });
    still.S.tag(new Set(), EAR);
    still.S.update(0.25, EAR, null);
    expect(still.shots).toHaveLength(0);
    const alone = rig({ time: 24 - 6 / 3600, day: 365, people: 2 });
    alone.S.update(0.25, EAR, null);
    expect(alone.shots).toHaveLength(0);
  });
});

describe('the places of the feast', () => {
  it('name themselves to the book of lines', () => {
    const { S } = rig({ places: [TREE, { kind: 'seller', goods: 'food', name: 'БЛИНЫ', x: 5, y: 0, z: 5 }] });
    const where = new Set(['square']);
    S.tag(where, EAR);
    expect([...where]).toEqual(expect.arrayContaining(['tree', 'fair']));
    const far = new Set();
    S.tag(far, { x: 500, y: 1.7, z: 0 });
    expect(far.size).toBe(0);
  });
  it('the organ, the rink and the pans sound near them and stop when one leaves', () => {
    const { S, loops } = rig({ places: [{ kind: 'carousel', x: 60, y: 0, z: 0 }, { kind: 'rink', x: 20, y: 0, z: 0 }, { kind: 'seller', goods: 'food', x: 5, y: 0, z: 5 }] });
    S.tag(new Set(), EAR);
    S.update(0.25, EAR, null);
    expect([...loops.keys()].sort()).toEqual(['carousel.organ', 'fair.pans', 'skate.rink']);
    S.update(0.25, { x: 900, y: 1.7, z: 0 }, null);
    expect(loops.size).toBe(0);
  });
  it('people under the shells speak of them, those a long way off do not', () => {
    const { S } = rig({ day: 1, time: 0.1, fireworks: { active: true, place: { x: 0, y: 0, z: -800 }, next: { since: 60, length: 600 } } });
    const a = new Set(['embankment']);
    S.tag(a, EAR);
    expect(a.has('salute')).toBe(true);
    const b = new Set(['street']);
    S.tag(b, { x: 0, y: 1.7, z: 3000 });
    expect(b.has('salute')).toBe(false);
  });
});

describe('what is called and heard is there', () => {
  it('every call is a line of a seller, for goods the fair has', () => {
    for (const [goods, id] of Object.entries(CALLS)) {
      expect([...FOOD, ...GOODS]).toContain(goods);
      expect(index.files[id], id).toMatchObject({ role: 'seller', kind: 'solo' });
    }
  });
  it('the countdown is ten seconds and a cheer', () => {
    const f = index.files.countdown;
    expect(f.kind).toBe('shot');
    expect(f.cuts).toHaveLength(1);
    expect(f.cuts[0][1]).toBeGreaterThan(14);
  });
  it('every sound of the feast and of the fireworks is in the library', () => {
    for (const n of ['carousel.organ', 'skate.rink', 'fair.pans', 'sparkler.fizz', 'sleigh.bells', 'salute.lift', 'salute.burst', 'salute.burst.street', 'salute.crackle', 'cannon', 'cannon.street']) expect(LIBRARY[n], n).toBeTruthy();
  });
});
