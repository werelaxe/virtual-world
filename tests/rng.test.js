import { describe, it, expect } from 'vitest';
import { hash32, hashCombine, hashString, seedFrom, hashFloat, mulberry32, Rng, rng } from '../src/core/rng.js';

describe('hashes', () => {
  it('are stable across runs and machines (golden values)', () => {
    // If one of these changes, every seeded look in the city changes with it. Do not "fix" the numbers.
    expect(hash32(0)).toBe(1684164658);
    expect(hash32(1)).toBe(1580013426);
    expect(hash32(123456)).toBe(3485773634);
    expect(hashString('facade')).toBe(776509307);
    expect(seedFrom('facade', 123456)).toBe(3366562734);
    expect(seedFrom(12345678901, -77)).toBe(346078355);
    expect(seedFrom(1.5)).toBe(2910167022);
    const r = rng('trees', '3_-2');
    expect(r.next()).toBe(0.5704950890503824);
    expect(r.next()).toBe(0.710654255701229);
  });

  it('return unsigned 32-bit integers', () => {
    for (const v of [0, 1, -1, 2 ** 31, 2 ** 32 - 1, 123456789]) {
      const h = hash32(v);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(2 ** 32);
    }
    expect(hashCombine(1, 2)).not.toBe(hashCombine(2, 1));
  });

  it('spread neighbouring inputs (avalanche)', () => {
    const seen = new Set();
    for (let i = 0; i < 10000; i++) seen.add(hash32(i) >>> 22); // top 10 bits
    expect(seen.size).toBe(1024);
  });
});

describe('seedFrom', () => {
  it('depends on order, type and every argument', () => {
    expect(seedFrom(1, 2)).not.toBe(seedFrom(2, 1));
    expect(seedFrom('a', 'b')).not.toBe(seedFrom('ab'));
    expect(seedFrom(1)).not.toBe(seedFrom('1'));
    expect(seedFrom(1, 2, 3)).not.toBe(seedFrom(1, 2, 4));
    expect(seedFrom('tile', '3_-2')).toBe(seedFrom('tile', '3_-2'));
  });

  it('handles ids beyond 32 bits, negative ids and floats', () => {
    // OSM node ids exceed 2^32; relation ids are stored negated
    expect(seedFrom(12345678901)).not.toBe(seedFrom(12345678901 - 2 ** 32));
    expect(seedFrom(-5)).not.toBe(seedFrom(5));
    expect(seedFrom(0.1)).not.toBe(seedFrom(0.2));
    expect(seedFrom(null)).toBe(seedFrom(undefined));
    expect(seedFrom(true)).not.toBe(seedFrom(false));
  });

  it('hashFloat is in [0, 1) and roughly uniform', () => {
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const f = hashFloat('u', i);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      sum += f;
    }
    expect(sum / 20000).toBeGreaterThan(0.49);
    expect(sum / 20000).toBeLessThan(0.51);
  });
});

describe('Rng', () => {
  it('is reproducible from the same ids', () => {
    const a = rng('building', 4567);
    const b = rng('building', 4567);
    const c = rng('building', 4568);
    const xs = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(xs);
    expect(Array.from({ length: 20 }, () => c.next())).not.toEqual(xs);
  });

  it('agrees with the bare mulberry32 function', () => {
    const f = mulberry32(42);
    const r = new Rng(42);
    for (let i = 0; i < 10; i++) expect(r.next()).toBe(f());
  });

  it('range, int and chance stay inside their bounds', () => {
    const r = rng('bounds');
    const counts = new Array(7).fill(0);
    for (let i = 0; i < 20000; i++) {
      const x = r.range(5, 10);
      expect(x).toBeGreaterThanOrEqual(5);
      expect(x).toBeLessThan(10);
      const k = r.int(1, 6);
      expect(Number.isInteger(k)).toBe(true);
      counts[k]++;
    }
    expect(counts[0]).toBe(0);
    for (let k = 1; k <= 6; k++) expect(counts[k]).toBeGreaterThan(20000 / 6 - 400); // both ends inclusive
    let hits = 0;
    for (let i = 0; i < 20000; i++) if (r.chance(0.25)) hits++;
    expect(hits / 20000).toBeGreaterThan(0.23);
    expect(hits / 20000).toBeLessThan(0.27);
  });

  it('pick, weighted, sign', () => {
    const r = rng('pick');
    const arr = ['a', 'b', 'c'];
    const seen = new Set();
    for (let i = 0; i < 200; i++) seen.add(r.pick(arr));
    expect([...seen].sort()).toEqual(arr);
    const w = [0, 0, 0];
    for (let i = 0; i < 10000; i++) w[r.weighted([1, 0, 3])]++;
    expect(w[1]).toBe(0);
    expect(w[2] / w[0]).toBeGreaterThan(2.6);
    expect(w[2] / w[0]).toBeLessThan(3.4);
    expect(r.weighted([0, 0])).toBe(-1);
    expect([-1, 1]).toContain(r.sign());
  });

  it('shuffle is a deterministic permutation', () => {
    const a = rng('shuffle').shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    const b = rng('shuffle').shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(a).toEqual(b);
    expect(a.slice().sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(a).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('gauss has the requested mean and deviation', () => {
    const r = rng('gauss');
    let sum = 0;
    let sq = 0;
    const n = 40000;
    for (let i = 0; i < n; i++) {
      const x = r.gauss(10, 2);
      sum += x;
      sq += (x - 10) ** 2;
    }
    expect(sum / n).toBeCloseTo(10, 1);
    expect(Math.sqrt(sq / n)).toBeCloseTo(2, 1);
  });

  it('fork gives independent, repeatable children and leaves the parent alone', () => {
    const parent = rng('parent');
    const before = new Rng(parent.seed).next();
    const c1 = parent.fork('child', 1);
    const c2 = parent.fork('child', 2);
    const c1again = rng('parent').fork('child', 1);
    expect(c1.next()).toBe(c1again.next());
    expect(c1.seed).not.toBe(c2.seed);
    expect(parent.next()).toBe(before); // forking consumed nothing
  });
});
