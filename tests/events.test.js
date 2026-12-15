import { describe, it, expect, vi } from 'vitest';
import { Events } from '../src/core/events.js';

describe('Events', () => {
  it('delivers payloads to listeners and counts them', () => {
    const ev = new Events();
    const got = [];
    ev.on('tile:loaded', (p) => got.push(p.key));
    ev.on('tile:loaded', (p, type) => got.push(type));
    expect(ev.emit('tile:loaded', { key: '1_2' })).toBe(2);
    expect(got).toEqual(['1_2', 'tile:loaded']);
    expect(ev.emit('nobody:listens')).toBe(0);
    expect(ev.count('tile:loaded')).toBe(2);
  });

  it('on returns an unsubscribe function; off removes a listener', () => {
    const ev = new Events();
    const a = vi.fn();
    const b = vi.fn();
    const offA = ev.on('x', a);
    ev.on('x', b);
    offA();
    ev.emit('x');
    ev.off('x', b);
    ev.emit('x');
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
    expect(ev.count('x')).toBe(0);
    ev.off('x', b); // removing twice is harmless
    ev.off('unknown', b);
  });

  it('once fires a single time', () => {
    const ev = new Events();
    const fn = vi.fn();
    ev.once('x', fn);
    ev.emit('x', 1);
    ev.emit('x', 2);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(1, 'x');
  });

  it('wildcard listeners see every event with its type', () => {
    const ev = new Events();
    const seen = [];
    ev.on('*', (payload, type) => seen.push([type, payload]));
    ev.emit('a', 1);
    ev.emit('b', 2);
    expect(seen).toEqual([
      ['a', 1],
      ['b', 2],
    ]);
  });

  it('a throwing listener is reported and does not stop the others', () => {
    const ev = new Events();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const after = vi.fn();
    ev.on('x', () => {
      throw new Error('bad listener');
    });
    ev.on('x', after);
    expect(() => ev.emit('x')).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
    expect(err).toHaveBeenCalledTimes(1);
    err.mockRestore();
  });

  it('listeners may subscribe and unsubscribe while an event is being delivered', () => {
    const ev = new Events();
    const calls = [];
    const late = () => calls.push('late');
    const offSelf = ev.on('x', () => {
      calls.push('self');
      offSelf();
      ev.on('x', late); // added during emit: not called in this round
    });
    ev.on('x', () => calls.push('second'));
    ev.emit('x');
    expect(calls).toEqual(['self', 'second']);
    ev.emit('x');
    expect(calls).toEqual(['self', 'second', 'second', 'late']);
  });

  it('clear removes listeners', () => {
    const ev = new Events();
    const fn = vi.fn();
    ev.on('a', fn);
    ev.on('b', fn);
    ev.clear('a');
    ev.emit('a');
    ev.emit('b');
    expect(fn).toHaveBeenCalledTimes(1);
    ev.clear();
    ev.emit('b');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
