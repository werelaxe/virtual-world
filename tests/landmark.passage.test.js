/**
 * Пассаж (src/cities/spb/landmarks/passage.js): what the photographs fix must stay: nine bays with ten pilasters between
 * the measured heights, the porch and the attic over the middle bay, the glass street behind, the mapped footprint, the
 * same outline at every level.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { KIND } from '../src/world/landmark/mats.js';
import { meta } from '../src/cities/spb/landmarks/passage.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const out = {};

beforeAll(async () => {
  for (const lod of LODS) out[lod] = await buildLandmark({ city: 'spb', id: 'passage', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

/** Middles of the clusters of glass on the Nevsky front between two heights. */
function windowsBetween(r, y0, y1) {
  const { position: p, aMat } = r.main.attributes, xs = [];
  for (let i = 0; i < p.length / 3; i++) if (aMat[i * 4] === KIND.glass && p[i * 3 + 2] > 88 && p[i * 3 + 1] > y0 && p[i * 3 + 1] < y1) xs.push(p[i * 3]);
  xs.sort((a, b) => a - b);
  const groups = [];
  for (const x of xs) {
    const g = groups[groups.length - 1];
    if (g && x - g[1] < 1.7) g[1] = x;
    else groups.push([x, x]);
  }
  return groups.map(([a, b]) => (a + b) / 2);
}

describe('passage', () => {
  it('has nine even bays in each of the two upper storeys', () => {
    for (const [y0, y1] of [[8.7, 8.9], [14.1, 14.3]]) {
      const w = windowsBetween(out.near, y0, y1);
      expect(w.length).toBe(9);
      for (let i = 1; i < 9; i++) expect(w[i] - w[i - 1]).toBeCloseTo(3.42, 1);
    }
  });

  it('covers the mapped building; only the porch, the cornices and the hall over Italyanskaya step out', async () => {
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'passage'), 60203061);
    const b = out.near.bounds;
    expect(o.bounds.minX - b[0]).toBeGreaterThan(0);
    expect(o.bounds.minX - b[0]).toBeLessThan(1.3);
    expect(b[3] - o.bounds.maxX).toBeGreaterThan(0);
    expect(b[3] - o.bounds.maxX).toBeLessThan(1.3);
    expect(b[5] - o.bounds.maxZ).toBeLessThan(2.1);
    expect(o.bounds.minZ - b[2]).toBeGreaterThan(2);
    expect(o.bounds.minZ - b[2]).toBeLessThan(2.8);
  });

  it('keeps the measured heights at every level', () => {
    for (const lod of LODS) {
      const r = out[lod];
      expect(topOver(r, -2.2, 2.2, 88, 89.8)).toBeCloseTo(24.2, 0); // the pediment of the attic
      expect(Math.abs(topOver(r, -19, -5, 89.7, 90.6) - 20.4)).toBeLessThan(0.3); // the cornice
      expect(topOver(r, -2, 2, -60, 60)).toBeLessThan(23); // the glass street
      expect(topOver(r, -2, 2, -74, 73)).toBeGreaterThan(22);
      expect(topOver(r, -3, 3, 90, 91.2)).toBeGreaterThan(8.4); // the porch
    }
  });

  it('stays in its budgets, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(100000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(2500);
    for (const l of ['mid', 'far']) for (let i = 0; i < 6; i++) expect(Math.abs(out[l].bounds[i] - out.near.bounds[i])).toBeLessThan(0.6);
    expect(out.near.collision.segs.length).toBeGreaterThan(0);
  });

  it('has a card of its own, the same in both files', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    const card = JSON.parse(text).passage;
    expect(card.year).toBe('1846–1848');
    expect(card.osm).toEqual(meta.replaces);
  });
});
