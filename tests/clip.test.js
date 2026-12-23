// Cutting triangles along levels of one component (src/world/geom/clip.js): roofs, arched decks, the grid of a roadway.
import { describe, it, expect } from 'vitest';
import { clipTrianglesByLevels } from '../src/world/geom/clip.js';

const steps = (to, d) => Array.from({ length: Math.ceil(to / d) }, (_, k) => k * d);
/** Signed area of a soup in its first two components, and the area-weighted sum of component `c`. */
function moments(v, S, c) {
  let area = 0, sum = 0;
  for (let i = 0; i < v.length; i += 3 * S) {
    const a = ((v[i + S] - v[i]) * (v[i + 2 * S + 1] - v[i + 1]) - (v[i + 2 * S] - v[i]) * (v[i + S + 1] - v[i + 1])) / 2;
    area += a;
    sum += (a * (v[i + c] + v[i + S + c] + v[i + 2 * S + c])) / 3;
  }
  return { area, sum };
}
// a deck of 600 x 24 m, two triangles: x, y, z = x + 2y
const deck = [0, 0, 0, 600, 0, 600, 600, 24, 648, 0, 0, 0, 600, 24, 648, 0, 24, 48];

describe('clipTrianglesByLevels', () => {
  it('returns the input when no level runs through it', () => {
    expect(clipTrianglesByLevels(deck, 3, 0, [])).toBe(deck);
    expect(clipTrianglesByLevels(deck, 3, 0, [-1, 0, 600, 700])).toBe(deck);
  });

  it('keeps the surface and its attributes, and leaves no triangle across a level', () => {
    const levels = [-5, 0, 7, 7 + 5e-10, 100.5, 333, 599.9];
    const src = deck.slice();
    const out = clipTrianglesByLevels(deck, 3, 0, levels);
    expect(deck).toEqual(src);
    const a = moments(deck, 3, 2), b = moments(out, 3, 2);
    expect(b.area).toBeCloseTo(a.area, 6);
    expect(b.sum).toBeCloseTo(a.sum, 3);
    for (let i = 0; i < out.length; i += 9) {
      const lo = Math.min(out[i], out[i + 3], out[i + 6]), hi = Math.max(out[i], out[i + 3], out[i + 6]);
      for (const l of levels) expect(lo < l - 2e-9 && hi > l + 2e-9).toBe(false);
      // the winding stays
      expect((out[i + 3] - out[i]) * (out[i + 7] - out[i + 1]) - (out[i + 6] - out[i]) * (out[i + 4] - out[i + 1])).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it('puts the cuts of an edge shared by two triangles on the same points, whichever way it runs', () => {
    const levels = steps(600, 2.4);
    const one = clipTrianglesByLevels(deck.slice(0, 9), 3, 0, levels);
    const two = clipTrianglesByLevels(deck.slice(9), 3, 0, levels);
    const onDiagonal = (v) => {
      const set = new Set();
      for (let i = 0; i < v.length; i += 3) if (Math.abs(v[i + 1] - v[i] * 0.04) < 1e-9) set.add(`${v[i]},${v[i + 1]},${v[i + 2]}`);
      return [...set].sort();
    };
    expect(onDiagonal(one).length).toBe(251);
    expect(onDiagonal(one)).toEqual(onDiagonal(two));
  });

  it('makes triangles by the number of cells, not by its square', () => {
    // 250 columns x 10 rows; every triangle of one level cut again at the next would come to 84 000
    const cut = clipTrianglesByLevels(clipTrianglesByLevels(deck, 3, 0, steps(600, 2.4)), 3, 1, steps(24, 2.4));
    expect(cut.length / 9).toBeGreaterThan(2 * 2500);
    expect(cut.length / 9).toBeLessThan(5 * 2500);
  });
});
