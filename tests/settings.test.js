import { describe, it, expect, vi } from 'vitest';
import { Settings, PRESETS } from '../src/core/settings.js';
import { Events } from '../src/core/events.js';

/** In-memory stand-in for localStorage. */
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
}

const distance = {
  key: 'trees.distance',
  label: 'Дальность деревьев',
  category: 'Графика',
  type: 'range',
  min: 100,
  max: 2000,
  step: 50,
  default: 600,
  presets: { low: 250, medium: 400, high: 600, ultra: 1200 },
};
const sensitivity = { key: 'player.sensitivity', label: 'Чувствительность', category: 'Управление', type: 'range', min: 0.2, max: 3, step: 0.05, default: 1 };
const shadows = { key: 'sky.shadows', label: 'Тени', category: 'Графика', type: 'bool', default: true, presets: { low: false } };
const mapSize = {
  key: 'sky.shadowMapSize',
  label: 'Разрешение теней',
  type: 'select',
  options: [
    { value: 1024, label: '1024' },
    { value: 2048, label: '2048' },
  ],
  default: 2048,
};

describe('Settings: definitions and values', () => {
  it('has the four presets, weakest first', () => {
    expect(PRESETS).toEqual(['low', 'medium', 'high', 'ultra']);
  });

  it('resolves override -> preset -> default', () => {
    const s = new Settings({ storage: null, preset: 'medium' });
    expect(s.define(distance)).toBe(400);
    expect(s.define(sensitivity)).toBe(1); // no presets: default
    expect(s.define(shadows)).toBe(true); // preset has no value for "medium": default
    s.set('trees.distance', 900);
    expect(s.get('trees.distance')).toBe(900);
    expect(s.isOverridden('trees.distance')).toBe(true);
    s.reset('trees.distance');
    expect(s.get('trees.distance')).toBe(400);
    expect(s.get('no.such.key')).toBeUndefined();
    expect(s.has('trees.distance')).toBe(true);
  });

  it('validates: clamps and snaps ranges, rejects NaN and unknown options, coerces booleans', () => {
    const s = new Settings({ storage: null });
    s.define(distance);
    s.define(shadows);
    s.define(mapSize);
    expect(s.set('trees.distance', 99999)).toBe(2000);
    expect(s.set('trees.distance', -5)).toBe(100);
    expect(s.set('trees.distance', 333)).toBe(350);
    expect(s.set('trees.distance', '450')).toBe(450);
    expect(s.set('trees.distance', 'abc')).toBe(450); // unchanged
    expect(s.set('sky.shadows', 'false')).toBe(false);
    expect(s.set('sky.shadows', 1)).toBe(true);
    expect(s.set('sky.shadowMapSize', '1024')).toBe(1024); // string from a URL matches the numeric option
    expect(s.set('sky.shadowMapSize', 512)).toBe(1024); // not an option: ignored
  });

  it('rejects bad definitions', () => {
    const s = new Settings({ storage: null });
    expect(() => s.define({ label: 'x', type: 'bool', default: true })).toThrow();
    expect(() => s.define({ key: 'a.b', label: 'x', type: 'colour', default: 1 })).toThrow();
    expect(() => s.define({ key: 'a.c', label: 'x', type: 'select', default: 1 })).toThrow();
  });

  it('lists definitions and groups the visible ones by category', () => {
    const s = new Settings({ storage: null });
    s.define(distance);
    s.define(sensitivity);
    s.define(shadows);
    s.define({ key: 'internal.flag', label: 'скрыто', type: 'bool', default: false, hidden: true });
    expect(s.list().map((d) => d.key)).toEqual(['trees.distance', 'player.sensitivity', 'sky.shadows', 'internal.flag']);
    const cats = s.categories();
    expect(cats.map((c) => c.category)).toEqual(['Графика', 'Управление']);
    expect(cats[0].items.map((d) => d.key)).toEqual(['trees.distance', 'sky.shadows']);
  });
});

describe('Settings: change notification', () => {
  it('calls key listeners, wildcard listeners and the event bus, only on real changes', () => {
    const events = new Events();
    const bus = vi.fn();
    events.on('settings:changed', bus);
    const s = new Settings({ storage: null, events });
    s.define(distance);
    const onKey = vi.fn();
    const onAny = vi.fn();
    const off = s.onChange('trees.distance', onKey);
    s.onChange('*', onAny);
    s.set('trees.distance', 800);
    s.set('trees.distance', 800); // same value: silent
    expect(onKey).toHaveBeenCalledTimes(1);
    expect(onKey).toHaveBeenCalledWith(800, 600, 'trees.distance');
    expect(onAny).toHaveBeenCalledTimes(1);
    expect(bus).toHaveBeenCalledWith({ key: 'trees.distance', value: 800, previous: 600 }, 'settings:changed');
    off();
    s.set('trees.distance', 700);
    expect(onKey).toHaveBeenCalledTimes(1);
    expect(onAny).toHaveBeenCalledTimes(2);
  });

  it('accepts onChange in the definition; a throwing listener does not break set', () => {
    const s = new Settings({ storage: null });
    const fn = vi.fn();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    s.define({ ...distance, onChange: fn });
    s.onChange('trees.distance', () => {
      throw new Error('bad listener');
    });
    const after = vi.fn();
    s.onChange('trees.distance', after);
    expect(() => s.set('trees.distance', 1000)).not.toThrow();
    expect(fn).toHaveBeenCalledWith(1000, 600, 'trees.distance');
    expect(after).toHaveBeenCalled();
    err.mockRestore();
  });
});

describe('Settings: presets', () => {
  it('applyPreset changes preset-controlled values, drops their overrides, keeps the others', () => {
    const events = new Events();
    const presetEvent = vi.fn();
    events.on('settings:preset', presetEvent);
    const s = new Settings({ storage: null, events });
    s.define(distance);
    s.define(sensitivity);
    s.define(shadows);
    s.set('trees.distance', 900);
    s.set('player.sensitivity', 2);
    expect(s.custom).toBe(true);
    const changed = vi.fn();
    s.onChange('*', (v, p, k) => changed(k, v));
    expect(s.applyPreset('low')).toBe(true);
    expect(s.preset).toBe('low');
    expect(s.custom).toBe(false);
    expect(s.get('trees.distance')).toBe(250);
    expect(s.get('sky.shadows')).toBe(false);
    expect(s.get('player.sensitivity')).toBe(2); // not preset-controlled: untouched
    expect(changed).toHaveBeenCalledWith('trees.distance', 250);
    expect(changed).toHaveBeenCalledWith('sky.shadows', false);
    expect(changed).not.toHaveBeenCalledWith('player.sensitivity', expect.anything());
    expect(presetEvent).toHaveBeenCalledWith({ preset: 'low' }, 'settings:preset');
    expect(s.applyPreset('insane')).toBe(false);
    expect(s.preset).toBe('low');
  });

  it('a preset chosen before a system defined its settings still wins over stored overrides', () => {
    const storage = fakeStorage({ 'vw.settings.v1': JSON.stringify({ preset: 'ultra', values: { 'trees.distance': 1900, 'player.sensitivity': 2.5 } }) });
    const s = new Settings({ storage });
    expect(s.preset).toBe('ultra');
    s.applyPreset('low', { persist: false }); // ?quality=low
    expect(s.define(distance)).toBe(250);
    expect(s.define(sensitivity)).toBe(2.5); // user preference without presets survives
  });
});

describe('Settings: persistence', () => {
  it('stores overrides and the preset, and restores them, also for settings defined later', () => {
    const storage = fakeStorage();
    const a = new Settings({ storage });
    a.define(distance);
    a.set('trees.distance', 1500);
    a.applyPreset('medium');
    a.set('trees.distance', 1500);
    a.set('audio.volume', 0.3); // not defined yet in this session
    const saved = JSON.parse(storage.data['vw.settings.v1']);
    expect(saved).toEqual({ preset: 'medium', values: { 'trees.distance': 1500, 'audio.volume': 0.3 } });

    const b = new Settings({ storage });
    expect(b.preset).toBe('medium');
    expect(b.get('trees.distance')).toBeUndefined(); // not defined yet
    expect(b.define(distance)).toBe(1500);
    expect(b.define({ key: 'audio.volume', label: 'Громкость', type: 'range', min: 0, max: 1, step: 0.05, default: 0.8 })).toBe(0.3);
  });

  it('drops a stored value that is no longer valid', () => {
    const storage = fakeStorage({ 'vw.settings.v1': JSON.stringify({ preset: 'high', values: { 'sky.shadowMapSize': 512, 'trees.distance': 'junk' } }) });
    const s = new Settings({ storage });
    expect(s.define(mapSize)).toBe(2048);
    expect(s.define(distance)).toBe(600);
  });

  it('persist: false never touches storage (screenshot mode)', () => {
    const storage = fakeStorage({ 'vw.settings.v1': JSON.stringify({ preset: 'low', values: { 'trees.distance': 150 } }) });
    const s = new Settings({ storage, persist: false });
    expect(s.preset).toBe('high');
    expect(s.define(distance)).toBe(600);
    s.set('trees.distance', 700);
    expect(JSON.parse(storage.data['vw.settings.v1']).values['trees.distance']).toBe(150);
  });

  it('a session-only set does not persist', () => {
    const storage = fakeStorage();
    const s = new Settings({ storage });
    s.define(distance);
    s.set('trees.distance', 700, { persist: false });
    expect(storage.data['vw.settings.v1']).toBeUndefined();
    expect(s.get('trees.distance')).toBe(700);
  });

  it('survives storage that throws or holds garbage', () => {
    const throwing = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('quota');
      },
    };
    const s = new Settings({ storage: throwing });
    s.define(distance);
    expect(() => s.set('trees.distance', 800)).not.toThrow();
    expect(s.get('trees.distance')).toBe(800);
    const garbage = new Settings({ storage: fakeStorage({ 'vw.settings.v1': '{not json' }) });
    expect(garbage.preset).toBe('high');
    expect(garbage.define(distance)).toBe(600);
  });
});
