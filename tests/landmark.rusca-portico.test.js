/**
 * Портик Руска (src/cities/spb/landmarks/rusca-portico.js): what the photographs fix must stay: six columns to the front in
 * the rhythm of the triglyphs, the heights, the mapped rectangle, and an open porch to walk through.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { indexTileData } from '../src/ui/worldInfo.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { meta, FRONT, SIDE, HX, HZ, Y, OSM_ID } from '../src/cities/spb/landmarks/rusca-portico.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const out = {};

beforeAll(async () => {
  for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'rusca-portico', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

describe('rusca-portico', () => {
  it('replaces the mapped portico and its podium is the mapped rectangle', async () => {
    expect(meta.replaces).toEqual([OSM_ID]);
    const b = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'rusca-portico'), OSM_ID).bounds;
    expect(b.maxX).toBeCloseTo(HX, 1);
    expect(b.minX).toBeCloseTo(-HX, 1);
    expect(b.maxZ).toBeCloseTo(HZ, 1);
    expect(b.minZ).toBeCloseTo(-HZ, 1);
  });

  it('spaces the columns by whole triglyphs: 2, 3, 3, 3, 2 to the front and 3, 5, 3 to the side', () => {
    const u = (2 * FRONT[2]) / 13, v = (2 * SIDE[1]) / 11;
    expect((2 * FRONT[0]) / u).toBeCloseTo(3, 1);
    expect((FRONT[1] - FRONT[0]) / u).toBeCloseTo(3, 1);
    expect((FRONT[2] - FRONT[1]) / u).toBeCloseTo(2, 1);
    expect((2 * SIDE[0]) / v).toBeCloseTo(5, 1);
    expect((SIDE[1] - SIDE[0]) / v).toBeCloseTo(3, 1);
  });

  it('stays in its budgets, one draw call, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(60000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.22);
    expect(out.far.tris).toBeLessThan(2500);
    for (const l of ['near', 'mid', 'far']) expect(Math.abs(out[l].bounds[4] - Y.apex)).toBeLessThan(0.1);
    for (const l of ['mid', 'far']) for (let i = 0; i < 6; i++) expect(Math.abs(out[l].bounds[i] - out.near.bounds[i])).toBeLessThan(0.3);
  });

  it('lets one walk up the steps, between the columns and along the porch', () => {
    const { segs } = out.near.collision;
    const a = (meta.facing * Math.PI) / 180;
    /** Distance from a point of the plan (local metres) to the nearest wall that stops a man standing at height `y`. */
    const wall = (x, z, y) => {
      const px = z * Math.sin(a) - x * Math.cos(a), pz = -z * Math.cos(a) - x * Math.sin(a);
      let best = Infinity;
      for (let i = 0; i < segs.length; i += 6) {
        if (segs[i + 4] > y + 1.8 || segs[i + 5] < y + 0.55) continue; // over his head, or low enough to step on
        const [ax, az, bx, bz] = segs.subarray(i, i + 4);
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(px - ax - t * dx, pz - az - t * dz));
      }
      return best;
    };
    const f = Y.floor + (meta.ground === 'curb' ? CONST.curbHeight : 0);
    for (let z = HZ - 0.1; z > 3.9; z -= 0.2) expect(wall(0, z, f), `axis at ${z}`).toBeGreaterThan(0.4); // in between the middle columns
    for (let x = -6; x <= 6; x += 0.25) expect(wall(x, 4.3, f), `porch at ${x}`).toBeGreaterThan(0.4); // along the porch
    expect(wall(FRONT[0] - 0.6, SIDE[1], f)).toBeLessThan(0.1); // a column
    expect(wall(0, 3.34, f)).toBeLessThan(0.02); // the front wall
  });

  it('answers with its own card', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    const card = JSON.parse(text)['rusca-portico'];
    expect(card.architect).toContain('Руска');
    const data = { buildings: [{ id: OSM_ID, p: [[0, 0, 9000, 0, 9000, 9000, 0, 9000]], yr: 1806, ar: 'classicism' }] };
    const places = [{ id: 'rusca-portico', name: card.name, osm: card.osm, x: 1e6, z: 1e6 }];
    expect(indexTileData(data, 0, 0, places).buildings[0].landmark).toBe('rusca-portico');
  });
});
