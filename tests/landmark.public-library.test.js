/**
 * Российская национальная библиотека (src/cities/spb/landmarks/public-library.js): what the photographs fix must stay:
 * the count of columns, windows and statues, the common heights of the three buildings, the mapped footprint, the same
 * outline at every level.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { meta, OSM_ID, Y, BAYS, COLUMNS, CORNER_COLUMNS, STATUE_COUNT, isWindow } from '../src/cities/spb/landmarks/public-library.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const out = {};

beforeAll(async () => {
  for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'public-library', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

describe('public-library', () => {
  it('has eighteen columns, nine windows and ten statues on the square, six columns on the corner', () => {
    expect(COLUMNS).toBe(18);
    expect(CORNER_COLUMNS).toBe(6);
    const windows = Array.from({ length: BAYS }, (_, i) => isWindow(i));
    expect(windows.filter(Boolean).length).toBe(9);
    expect(windows.filter((w) => !w).length).toBe(STATUE_COUNT);
    expect(isWindow((BAYS - 1) / 2)).toBe(true); // the door and the window over it stand in the middle
  });

  it('covers the mapped building and only it', async () => {
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'public-library'), OSM_ID);
    const b = out.near.bounds;
    // only cornices, steps and lanterns step out
    for (const [a, c] of [[o.bounds.minX, b[0]], [o.bounds.minZ, b[2]]]) {
      expect(a - c).toBeGreaterThan(-0.1);
      expect(a - c).toBeLessThan(1.3);
    }
    for (const [a, c] of [[o.bounds.maxX, b[3]], [o.bounds.maxZ, b[5]]]) {
      expect(c - a).toBeGreaterThan(-0.1);
      expect(c - a).toBeLessThan(1.3);
    }
  });

  it('keeps the measured heights at every level', () => {
    for (const lod of ['near', 'mid', 'far']) {
      const r = out[lod];
      expect(topOver(r, -91, -88, 14, 16)).toBeCloseTo(Y.parapet, 0); // Vorotilov's risalit
      expect(topOver(r, 86, 89, 14.6, 16)).toBeCloseTo(Y.parapet, 0); // the northern wing
      expect(topOver(r, 30, 36, 11, 14.6)).toBeGreaterThan(24); // Minerva
    }
  });

  it('stays in its budgets, two draw calls, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, Math.round(out[l].ms), JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(260000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(2500);
    for (const l of ['mid', 'far']) {
      for (const i of [0, 2]) {
        expect(Math.abs(out[l].bounds[i] - out.near.bounds[i])).toBeLessThan(0.6);
        expect(Math.abs(out[l].bounds[i + 3] - out.near.bounds[i + 3])).toBeLessThan(0.6);
      }
    }
    expect(out.near.collision.segs.length).toBeGreaterThan(0);
  });

  it('has a card on the right building: Fontanka 36 is not the library, Sadovaya 18 is another house', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    expect(JSON.parse(text)['public-library'].osm).toEqual([OSM_ID]);
    const table = JSON.parse(readFileSync(new URL('../tools/enrich/cities/spb_landmarks.json', import.meta.url), 'utf8')).landmarks;
    const row = table.find((r) => r.n === 'Российская национальная библиотека');
    expect([].concat(row.osm)).toContain(OSM_ID);
    expect([].concat(row.osm)).not.toContain(-3801087);
  });
});
