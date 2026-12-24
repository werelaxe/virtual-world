/**
 * Корпус Бенуа Русского музея (src/cities/spb/landmarks/benois-wing.js): what the photographs fix must stay: the count
 * of columns and windows, the heights of the canal front, the mapped footprint, the same outline at every level.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { indexTileData } from '../src/ui/worldInfo.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { meta, CANAL_COLUMNS, GARDEN_WINDOWS, STREET_WINDOWS } from '../src/cities/spb/landmarks/benois-wing.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const out = {};

beforeAll(async () => {
  for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'benois-wing', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

describe('benois-wing', () => {
  it('has eighteen columns on the canal, in mirror order, a pair on each side of the portal', () => {
    expect(CANAL_COLUMNS.length).toBe(18);
    const mid = (CANAL_COLUMNS[0] + CANAL_COLUMNS[17]) / 2;
    for (let i = 0; i < 9; i++) expect(CANAL_COLUMNS[i] + CANAL_COLUMNS[17 - i]).toBeCloseTo(2 * mid, 5);
    const gaps = CANAL_COLUMNS.slice(1).map((s, i) => s - CANAL_COLUMNS[i]);
    expect(gaps.filter((d) => d < 2).length).toBe(4);
    expect(gaps[8]).toBeGreaterThan(6);
    expect(GARDEN_WINDOWS.length).toBe(7);
    expect(STREET_WINDOWS.length).toBe(7);
  });

  it('covers the mapped building and only it', async () => {
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'benois-wing'), -2614477);
    const b = out.near.bounds;
    // the granite, the columns and the cornice step out by less than 2.2 m
    for (const [a, c] of [[o.bounds.minX, b[0]], [o.bounds.minZ, b[2]]]) {
      expect(a - c).toBeGreaterThan(-0.3);
      expect(a - c).toBeLessThan(2.2);
    }
    for (const [a, c] of [[o.bounds.maxX, b[3]], [o.bounds.maxZ, b[5]]]) {
      expect(c - a).toBeGreaterThan(-0.3);
      expect(c - a).toBeLessThan(2.6);
    }
  });

  it('keeps the measured heights at every level', () => {
    for (const lod of ['near', 'mid', 'far']) {
      const r = out[lod];
      expect(topOver(r, -41, 41, -8, -4)).toBeGreaterThan(23.3); // the ridge of the glass roof
      expect(topOver(r, -41, 41, -8, -4)).toBeLessThan(24.7);
      expect(topOver(r, -6.3, 6.3, -0.6, 0.6)).toBeCloseTo(20.3, 0); // the raised middle of the parapet
      expect(topOver(r, -42, -38, -0.6, 0.6)).toBeCloseTo(18.95, 0); // the corner
    }
  });

  it('stays in its budgets, two draw calls, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(200000);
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

  it('answers with its own card, not with the style guessed from the year 1919', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    const card = JSON.parse(text)['benois-wing'];
    expect(card.style).toBe('неоклассицизм');
    expect(card.year).toBe('1914–1919');
    const data = { buildings: [{ id: -2614477, p: [[0, 0, 9000, 0, 9000, 9000, 0, 9000]], yr: 1919, ar: 'constructivism' }] };
    const places = [{ id: 'benois-wing', name: card.name, osm: card.osm, x: 1e6, z: 1e6 }];
    expect(indexTileData(data, 0, 0, places).buildings[0].landmark).toBe('benois-wing');
  });
});
