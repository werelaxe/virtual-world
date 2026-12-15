import { describe, it, expect, vi } from 'vitest';
import { Scheduler } from '../src/core/scheduler.js';

/** Burn roughly `ms` milliseconds. */
function spin(ms) {
  const t = performance.now();
  while (performance.now() - t < ms) {
    // busy wait
  }
}

describe('Scheduler', () => {
  it('runs higher priorities first and equal priorities in insertion order', () => {
    const s = new Scheduler();
    const order = [];
    s.add(() => order.push('a'));
    s.add(() => order.push('b'));
    s.add(() => order.push('urgent'), { priority: 10 });
    s.add(() => order.push('later'), { priority: -10 });
    s.add(() => order.push('c'));
    expect(s.pending).toBe(5);
    s.flush();
    expect(order).toEqual(['urgent', 'a', 'b', 'c', 'later']);
    expect(s.pending).toBe(0);
    expect(s.completed).toBe(5);
  });

  it('stops when the frame budget is used up, but always makes progress', () => {
    const s = new Scheduler({ budgetMs: 5 });
    let done = 0;
    for (let i = 0; i < 10; i++) {
      s.add(() => {
        spin(3);
        done++;
      });
    }
    s.tick();
    expect(done).toBeGreaterThanOrEqual(1);
    expect(done).toBeLessThan(10);
    const afterFirst = done;
    s.tick(0); // zero budget still runs one job
    expect(done).toBe(afterFirst + 1);
    let ticks = 0;
    while (s.pending > 0 && ticks++ < 100) s.tick();
    expect(done).toBe(10);
    expect(s.tick()).toBe(0);
  });

  it('runs generator jobs one step per slot and keeps them at their priority', () => {
    const s = new Scheduler();
    const order = [];
    s.add(function* () {
      order.push('g1');
      yield;
      order.push('g2');
      yield;
      order.push('g3');
    });
    s.add(() => order.push('plain'));
    s.tick(0);
    expect(order).toEqual(['g1']);
    expect(s.pending).toBe(2);
    s.flush();
    expect(order).toEqual(['g1', 'g2', 'g3', 'plain']);
  });

  it('run() resolves with the result, also of a generator', async () => {
    const s = new Scheduler();
    const a = s.run(() => 7);
    const b = s.run(function* () {
      yield;
      return 'done';
    });
    s.flush();
    await expect(a).resolves.toBe(7);
    await expect(b).resolves.toBe('done');
  });

  it('a throwing job is reported and does not stop the queue; run() rejects', async () => {
    const s = new Scheduler();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const after = vi.fn();
    s.add(() => {
      throw new Error('upload failed');
    }, { label: 'tile 1_2' });
    const p = s.run(() => {
      throw new Error('rejected');
    });
    s.add(after);
    expect(() => s.flush()).not.toThrow();
    expect(after).toHaveBeenCalled();
    expect(err).toHaveBeenCalledTimes(1);
    await expect(p).rejects.toThrow('rejected');
    err.mockRestore();
  });

  it('cancel removes a job; a cancelled run() rejects with AbortError', async () => {
    const s = new Scheduler();
    const fn = vi.fn();
    const job = s.add(fn);
    job.cancel();
    job.cancel();
    const ac = new AbortController();
    const p = s.run(fn, { signal: ac.signal });
    ac.abort();
    s.flush();
    expect(fn).not.toHaveBeenCalled();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(s.pending).toBe(0);
  });

  it('jobs may add jobs; clear drops everything', () => {
    const s = new Scheduler();
    const order = [];
    s.add(() => {
      order.push('parent');
      s.add(() => order.push('child'), { priority: 100 });
    });
    s.add(() => order.push('sibling'));
    s.flush();
    expect(order).toEqual(['parent', 'child', 'sibling']);
    s.add(() => order.push('never'));
    s.clear();
    s.flush();
    expect(order).not.toContain('never');
  });
});
