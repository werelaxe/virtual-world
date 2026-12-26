/**
 * The spoken lines, stop announcements and crowds of `public/data/sounds/voices/` and `public/data/spb/voices/`
 * (scripts/pack-voices.py): the indexes describe what is on the disk, and the game can find every line and stop.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SampleBank } from '../src/audio/samples.js';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const DIRS = { general: 'public/data/sounds/voices/', spb: 'public/data/spb/voices/' };
const index = Object.fromEntries(Object.entries(DIRS).map(([k, d]) => [k, JSON.parse(read(`${d}index.json`))]));
const all = Object.entries(DIRS).flatMap(([k, d]) => Object.entries(index[k].files).map(([id, f]) => ({ id, d, ...f })));
const lines = all.filter((f) => f.turns);

describe('the files of the voices', () => {
  it('are all there, all listed, and small together', () => {
    let sum = 0;
    for (const [k, d] of Object.entries(DIRS)) {
      const files = readdirSync(new URL(d, root)).filter((f) => f.endsWith('.mp3'));
      expect(files.sort()).toEqual(Object.values(index[k].files).map((f) => f.f).sort());
    }
    for (const f of all) {
      expect(statSync(new URL(f.d + f.f, root)).size, f.id).toBe(f.bytes);
      sum += f.bytes;
    }
    // (with the recordings at most 15 MB: audio.samples.test.js)
    expect(sum).toBeLessThan(7e6);
  });

  it('are read by the bank of recordings: ids do not collide, cuts lie inside the file', () => {
    const bank = new SampleBank({ fetch: async () => null, decode: async () => null });
    for (const [k, d] of Object.entries(DIRS)) bank.add(index[k], d);
    expect(bank.files.size).toBe(all.length);
    for (const f of all) {
      for (const [a, l] of f.cuts) {
        expect(a >= 0 && l > 0.1 && a + l <= f.dur + 0.011, `${f.id} ${a}+${l} of ${f.dur}`).toBe(true);
      }
      expect(f.level > 40 && f.level < 95 && f.ref > 0, f.id).toBe(true);
      expect(f.src.length, f.id).toBeGreaterThan(0);
    }
  });

  it('have beds that go on for a moment before and after the loop', () => {
    const beds = all.filter((f) => f.kind === 'bed');
    expect(beds.length).toBeGreaterThanOrEqual(5);
    for (const b of beds) {
      const [a, l] = b.cuts[0];
      expect(b.loop && a >= 0.2 && b.dur - a - l >= 0.2 && l >= 20 && l <= 40, b.id).toBe(true);
    }
  });
});

describe('the lines', () => {
  it('say who speaks, where and when', () => {
    const where = new Set(index.general.about.match(/where: ([^.]*)\./)[1].split(', '));
    expect(lines.length).toBeGreaterThanOrEqual(150);
    for (const l of lines) {
      for (const w of l.where) expect(where.has(w), `${l.id}: ${w}`).toBe(true);
      const [a, b] = l.hours;
      expect(a >= 0 && a <= 24 && b >= 0 && b <= 24, l.id).toBe(true);
      for (const s of l.season || []) expect(['winter', 'spring', 'summer', 'autumn']).toContain(s);
      for (const s of l.weather || []) expect(['rain', 'snow', 'sun', 'wind']).toContain(s);
      for (const t of l.turns) {
        expect(t.text.length > 1 && !/[+^_<>~]/.test(t.text) && 'mfc'.includes(t.sex) && t.t[1] > t.t[0] && t.t[1] <= l.dur + 0.02, `${l.id}: ${t.text}`).toBe(true);
      }
    }
  });

  it('have many voices, day and night, winter and summer', () => {
    const who = new Map(lines.flatMap((l) => l.turns.map((t) => [t.who, t.sex])));
    const count = (s) => [...who.values()].filter((x) => x === s).length;
    expect(count('m')).toBeGreaterThanOrEqual(8);
    expect(count('f')).toBeGreaterThanOrEqual(8);
    expect(count('c')).toBeGreaterThanOrEqual(2);
    for (const s of ['winter', 'summer']) expect(lines.filter((l) => l.season && l.season.includes(s)).length).toBeGreaterThan(5);
    expect(lines.filter((l) => l.hours[0] > l.hours[1] || l.hours[1] <= 4).length).toBeGreaterThan(5);
  });

  it('name places the game knows', () => {
    const info = JSON.parse(read('public/data/spb/landmarks-info.json'));
    const ids = info.landmarks ? (Array.isArray(info.landmarks) ? info.landmarks.map((l) => l.id) : Object.keys(info.landmarks)) : Object.keys(info);
    const known = new Set([...ids, ...Object.keys(index.spb.places), 'pier', 'canals', 'bridge-ahead', 'neva-ahead', 'metro']);
    for (const l of lines) for (const n of l.near || []) expect(known.has(n), `${l.id}: ${n}`).toBe(true);
    for (const l of Object.values(index.general.files)) expect(l.near).toBeUndefined();
  });
});

describe('the stops', () => {
  const nav = new URL('public/data/spb/nav.vwz', root);
  let names;
  beforeAll(() => {
    if (!existsSync(nav)) return;
    const b = readFileSync(nav);
    names = new Set(JSON.parse((b[0] === 0x1f ? gunzipSync(b) : b).toString('utf8')).names);
  }, 60000);

  it('point at files that say them', () => {
    const s = index.spb.stops;
    expect(Object.keys(s).length).toBeGreaterThan(150);
    for (const [name, id] of Object.entries(s)) {
      expect(index.spb.files[id] && index.spb.files[id].kind, name).toBe('stop');
      if (names) expect(names.has(name), name).toBe(true);
    }
    expect(index.spb.files['say-pa-next'].join).toBe('stop');
  });
});

it('every source is in the list of licences', () => {
  const doc = read('docs/sounds.md');
  for (const s of new Set(all.flatMap((f) => f.src))) {
    if (s.startsWith('silero-')) expect(doc).toContain('Silero');
    else if (s === 'common-voice-ru') expect(doc).toContain('Common Voice');
    else expect(doc, s).toContain(s.replace(/^(piper|freesound)-/, '').replace(/^aporee-/, 'aporee_'));
  }
});
