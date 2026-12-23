/** The waves behind a boat near the player (src/world/water/kelvin.js): the trail of strips the shader paints from. */
import { describe, it, expect } from 'vitest';
import { Kelvin, kelvinLevel, kelvinReach } from '../src/world/water/kelvin.js';

const STRIDE = 20;
const strips = (k) => {
  const out = [];
  for (let i = 0; i < k._count; i++) out.push(k.data.slice(i * STRIDE, (i + 1) * STRIDE));
  return out;
};
const sail = (k, uniforms, o) => {
  for (let i = 0; i < o.steps; i++) {
    uniforms.uTime.value += 0.1;
    const x = o.x + o.speed * 0.1 * i;
    k.trail(1, x, o.z || 0, 1, 0, { length: 14, beam: 3.6, speed: o.speed, strength: 1, behind: o.behind });
  }
};

describe('kelvin wake (life.md 8.4)', () => {
  it('lays one unbroken row of strips behind the bow, born in order', () => {
    const u = { uTime: { value: 10 } };
    const k = new Kelvin(u);
    sail(k, u, { x: 0, speed: 2, steps: 300 });
    const s = strips(k);
    expect(s.length).toBeGreaterThan(20);
    for (let i = 1; i < s.length; i++) {
      // the newer end of one is the older end of the next
      expect(s[i][0]).toBeCloseTo(s[i - 1][4], 4);
      expect(s[i][1]).toBeCloseTo(s[i - 1][5], 4);
      expect(s[i][8]).toBeGreaterThan(s[i - 1][8]);
    }
    // the last one ends at the bow
    expect(s[s.length - 1][4]).toBeCloseTo(0 + 0.2 * 299, 3);
    k.dispose();
  });

  it('has the waves behind a boat that has just come into sight', () => {
    const u = { uTime: { value: 10 } };
    const k = new Kelvin(u);
    sail(k, u, { x: 100, speed: 2, steps: 1, behind: (d, out) => ((out.x = 100 - d), (out.z = 0), true) });
    const s = strips(k);
    expect(s.length).toBeGreaterThan(8);
    expect(Math.min(...s.map((a) => a[0]))).toBeLessThan(70);
    for (const a of s) expect(a[8]).toBeLessThanOrEqual(a[9]);
    k.dispose();
  });

  it('knows how far the granite is on either side, and keeps the walls under a bridge', () => {
    const u = { uTime: { value: 10 } };
    // a canal 20 m wide along x, the boat 4 m right of its middle; a deck over it from x = 40 to 52
    const bank = (x, z) => {
      const d = 10 - Math.abs(z);
      return x > 40 && x < 52 ? -1 : Math.min(d, Math.max(x > 46 ? x - 52 : 40 - x, 0));
    };
    const k = new Kelvin(u, { bank });
    sail(k, u, { x: 0, z: 4, speed: 2.4, steps: 400 });
    for (const a of strips(k)) {
      expect(a[16]).toBeGreaterThan(12.4);
      expect(a[16]).toBeLessThan(15.2);
      expect(a[17]).toBeGreaterThan(4.6);
      expect(a[17]).toBeLessThan(7);
    }
    k.dispose();
  });

  it('starts a new trail after a jump and never outgrows its buffer', () => {
    const u = { uTime: { value: 10 } };
    const k = new Kelvin(u, { max: 64 });
    sail(k, u, { x: 0, speed: 6, steps: 900 });
    expect(k._count).toBe(64);
    u.uTime.value += 60;
    const n = k._next;
    sail(k, u, { x: 5000, speed: 6, steps: 1 });
    expect(k.data[n * STRIDE]).toBeCloseTo(5000, 0);
    k.dispose();
  });

  it('widens its square with the height of the eye', () => {
    expect(kelvinLevel(3)).toBe(0);
    expect(kelvinLevel(12)).toBe(1);
    expect(kelvinLevel(60)).toBe(2);
    // and does not flicker between two of them
    expect(kelvinLevel(8.5, 1)).toBe(1);
    expect(kelvinReach(60)).toBeGreaterThan(kelvinReach(3));
  });
});
