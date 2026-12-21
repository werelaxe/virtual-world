import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FLOOD_CAP } from '../src/world/landmark/material.js';

const ROOT = new URL('..', import.meta.url).pathname;

// the soft cap of the landmark floodlight, as the shader applies it (landmark/material.js COLOR_FRAGMENT)
const capped = (L, cap) => L / Math.sqrt(1 + (L * L) / (cap * cap));

describe('night floods: landmark floodlight cap', () => {
  it('keeps a pale wall under the wash cap and leaves dark stone and bronze almost as they are', () => {
    expect(FLOOD_CAP.wash).toBeGreaterThan(0.2);
    expect(FLOOD_CAP.wash).toBeLessThan(FLOOD_CAP.spot);
    // a pale wall (albedo 0.8) at full strength: 0.8 x 1.6
    expect(capped(1.28, FLOOD_CAP.wash)).toBeLessThan(FLOOD_CAP.wash);
    // dark bronze (0.05) keeps nearly all of its light, so it does not drown next to the walls
    expect(capped(0.08, FLOOD_CAP.wash)).toBeGreaterThan(0.97 * 0.08);
    // a spot at weight 2 on gilding still outshines the brightest washed wall
    expect(capped(0.6 * 1.6 * 3.5, FLOOD_CAP.spot)).toBeGreaterThan(2 * FLOOD_CAP.wash);
  });

  it('applies the cap in the shader of the landmark material', () => {
    const src = readFileSync(`${ROOT}src/world/landmark/material.js`, 'utf8');
    expect(src).toMatch(/FLOOD_CAP\.wash\.toFixed/);
    expect(src).toMatch(/inversesqrt\(1\.0 \+ lmFlL \* lmFlL/);
  });

  it('leaves the courtyards of Gostiny Dvor out of the floodlight (life.md 10.2: the fronts are lit)', () => {
    const src = readFileSync(`${ROOT}src/cities/spb/landmarks/gostiny-dvor.js`, 'utf8');
    expect(src).toMatch(/court: k\.mat\([^)]*flood: 0/);
    expect(src).toMatch(/courtRoof: k\.mat\([^)]*flood: 0/);
  });
});
