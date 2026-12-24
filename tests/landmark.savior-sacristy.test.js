/**
 * Часовня-ризница Иверской иконы у Спаса на Крови (src/cities/spb/landmarks/savior-sacristy.js): what two street
 * photographs fix must stay: the arcade, the heights of the octagon and its folded roof, the mapped square, the same
 * outline at every level.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { indexTileData } from '../src/ui/worldInfo.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { meta, ARCADE, PORCH, Y, GROUND, OSM_ID } from '../src/cities/spb/landmarks/savior-sacristy.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const out = {};

beforeAll(async () => {
  for (const lod of ['near', 'mid', 'far']) out[lod] = await buildLandmark({ city: 'spb', id: 'savior-sacristy', lod, constants: CONST, collision: lod === 'near' });
}, 60000);

/** Highest vertex over a rectangle of the plan. */
function topOver(r, x0, x1, z0, z1) {
  const p = r.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]);
  return y;
}

describe('savior-sacristy', () => {
  it('replaces the mapped sacristy and stands on its square', async () => {
    expect(meta.replaces).toEqual([OSM_ID]);
    const o = outlineOf(frameOf(meta, CONST), await loadSidecar('spb', 'savior-sacristy'), OSM_ID);
    const b = out.near.bounds;
    for (const d of [o.bounds.minX - b[0], o.bounds.minZ - b[2], b[3] - o.bounds.maxX, b[5] - o.bounds.maxZ]) {
      expect(d).toBeGreaterThan(-0.25);
      expect(d).toBeLessThan(0.6);
    }
  });

  it('has two free columns on each side of the porch and a pair at each pier of it', () => {
    expect(ARCADE).toEqual([3.7, 5.3]);
    expect(PORCH.length).toBe(2);
    expect(PORCH[1]).toBeLessThan(ARCADE[0]);
  });

  it('keeps the measured heights at every level', () => {
    for (const lod of ['near', 'mid', 'far']) {
      const r = out[lod];
      expect(topOver(r, -0.05, 0.05, 3.2, 4.3)).toBeCloseTo(Y.outer - GROUND, 0); // outer gable of the front side
      expect(topOver(r, -0.05, 0.05, 7.9, 8.6)).toBeCloseTo(Y.porch - GROUND, 0); // gable of the porch
      expect(topOver(r, 7.5, 7.8, 7.5, 7.8)).toBeCloseTo(4.93 - GROUND, 1); // tip of the corner pillar
      expect(r.bounds[4]).toBeCloseTo(Y.top - GROUND, 1);
    }
  });

  it('stays in its budgets, one draw call, no jump of outline between the levels', () => {
    if (process.env.LM_PRINT) for (const l in out) console.log(l, out[l].tris, JSON.stringify(out[l].bounds));
    expect(out.near.tris).toBeLessThan(80000);
    expect(out.mid.tris).toBeLessThan(out.near.tris * 0.2);
    expect(out.far.tris).toBeLessThan(2500);
    for (const l of ['mid', 'far']) for (let i = 0; i < 6; i++) expect(Math.abs(out[l].bounds[i] - out.near.bounds[i])).toBeLessThan(0.3);
  });

  it('leaves the arcade open: collision at its wall and at its columns, not between them', () => {
    const { segs } = out.near.collision;
    const a = (meta.facing * Math.PI) / 180;
    /** Distance from a point of the plan (local metres) to the nearest wall that reaches the height of a man. */
    const wall = (x, z) => {
      const px = z * Math.sin(a) - x * Math.cos(a), pz = -z * Math.cos(a) - x * Math.sin(a);
      let best = Infinity;
      for (let i = 0; i < segs.length; i += 6) {
        if (segs[i + 4] > 1.2) continue;
        const [ax, az, bx, bz] = segs.subarray(i, i + 4);
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(px - ax - t * dx, pz - az - t * dz));
      }
      return best;
    };
    expect(wall(4.5, 7.75)).toBeGreaterThan(0.35); // in a bay
    expect(wall(4.5, 7.33)).toBeLessThan(0.02); // the wall behind it
    expect(wall(ARCADE[0], 7.75)).toBeLessThan(0.02); // a column
    expect(wall(0, 7.9)).toBeGreaterThan(0.2); // in the porch
  });

  it('answers with its own card', () => {
    const text = readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(text).toBe(readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8'));
    const card = JSON.parse(text)['savior-sacristy'];
    expect(card.architect).toContain('Парланд');
    const data = { buildings: [{ id: OSM_ID, p: [[0, 0, 9000, 0, 9000, 9000, 0, 9000]], yr: 1907, ar: 'eclectic' }] };
    const places = [{ id: 'savior-sacristy', name: card.name, osm: card.osm, x: 1e6, z: 1e6 }];
    expect(indexTileData(data, 0, 0, places).buildings[0].landmark).toBe('savior-sacristy');
  });
});
