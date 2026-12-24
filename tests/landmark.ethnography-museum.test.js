/**
 * Этнографический музей (src/cities/spb/landmarks/ethnography-museum.js): what the photographs fix must stay: the axis between the
 * mapped pavilions, thirty columns, the heights of the steps of the middle, the way up into the porch.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { Env } from '../src/core/env.js';
import { indexTileData } from '../src/ui/worldInfo.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { LandmarkMaterials } from '../src/world/landmark/material.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { meta, PORCH, CORNER, WING, PAVILION, ENDS, Y, OSM_ID } from '../src/cities/spb/landmarks/ethnography-museum.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const out = {};

beforeAll(async () => {
  for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'ethnography-museum', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

describe('ethnography-museum', () => {
  it('replaces the mapped museum and lies symmetrically on its pavilions', async () => {
    expect(meta.replaces).toEqual([OSM_ID]);
    const b = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'ethnography-museum'), OSM_ID).bounds;
    expect(Math.abs(b.maxX - ENDS[1])).toBeLessThan(0.7);
    expect(Math.abs(b.minX + ENDS[1])).toBeLessThan(0.7);
    expect(Math.abs(b.minZ - out.near.bounds[2])).toBeLessThan(1.5);
    expect(Math.abs(b.maxZ - out.near.bounds[5])).toBeLessThan(1.2);
  });

  it('has the columns of the photographs: 6 in the porch, 1 + 7 in each wing, 4 before each pavilion', () => {
    expect(2 * (PORCH.length + 1 + WING.length + PAVILION.length)).toBe(30);
    for (let i = 1; i < WING.length; i++) expect(WING[i] - WING[i - 1]).toBeCloseTo(4.85, 2);
    expect(WING[0] - CORNER).toBeGreaterThan(3.8);
    expect(ENDS[0] - WING[6]).toBeGreaterThan(4.85);
  });

  it('stays in its budgets, one draw call, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(200000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(2500);
    for (const l of ['mid', 'far']) for (let i = 0; i < 6; i++) expect(Math.abs(out[l].bounds[i] - out.near.bounds[i])).toBeLessThan(0.5);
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
    const f = Y.floor + CONST.curbHeight;
    for (const x of [0, 7.3, -7.3]) for (let z = 0.4; z > -2.4; z -= 0.2) expect(wall(x, z, f), `bay ${x} at ${z}`).toBeGreaterThan(0.4);
    for (let x = -10; x <= 10; x += 0.25) expect(wall(x, -2.3, f), `porch at ${x}`).toBeGreaterThan(0.4);
    expect(wall(PORCH[1] + 0.6, -0.88, f)).toBeLessThan(0.1); // a column
    expect(wall(0, -3, f)).toBeLessThan(0.05); // the door
    expect(wall(30, -0.85, CONST.curbHeight)).toBeLessThan(0.05); // the granite foot of a wing
  });

  it('is lit by night in rows, from the foot and from its cornices', () => {
    const { rows, from, sides } = meta.flood;
    expect(rows[0]).toBe(0);
    for (let k = 1; k < rows.length; k++) expect(rows[k]).toBeGreaterThan(rows[k - 1]);
    expect(rows.length).toBeLessThanOrEqual(4);
    expect(rows[rows.length - 1]).toBeLessThan(meta.height);
    const mats = new LandmarkMaterials({ env: new Env() });
    const lit = mats.forMesh({ floodRows: rows, floodFrom: from, floodSides: sides, height: 27 });
    expect(lit.lm.uLmFloodRows.value.toArray()).toEqual(rows);
    expect(lit.lm.uLmFloodRake.value.toArray()).toEqual([from, sides]);
    // two cornices leave the others out of reach, and a model that names none keeps the even wash
    expect(mats.forMesh({ floodRows: [0, 10] }).lm.uLmFloodRows.value.toArray()).toEqual([0, 10, 1e4, 1e4]);
    expect(mats.forMesh({ floodStrength: 1 }).lm.uLmFloodRake.value.x).toBe(0);
    mats.dispose();
  });

  it('answers with its own card', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    const card = JSON.parse(text)['ethnography-museum'];
    expect(card.architect).toContain('Свиньин');
    const data = { buildings: [{ id: OSM_ID, p: [[0, 0, 9000, 0, 9000, 9000, 0, 9000]], yr: 1913, ar: 'neoclassical_revival' }] };
    const places = [{ id: 'ethnography-museum', name: card.name, osm: card.osm, x: 1e6, z: 1e6 }];
    expect(indexTileData(data, 0, 0, places).buildings[0].landmark).toBe('ethnography-museum');
  });
});
