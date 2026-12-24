/**
 * Vladimir Cathedral, its bell tower and its chapels (src/cities/spb/landmarks/vladimir-*.js): what the photographs fix must
 * stay: five domes, the tiers of the tower, the mapped footprints, the same outline at every level, the budgets.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import * as cathedral from '../src/cities/spb/landmarks/vladimir-cathedral.js';
import * as tower from '../src/cities/spb/landmarks/vladimir-bell-tower.js';
import * as chapels from '../src/cities/spb/landmarks/vladimir-chapels.js';

const CONST = { curbHeight: 0.15, waterLevel: -2.6, origin: [30.31577, 59.93903] };
const LODS = ['near', 'mid', 'far'];
const MODELS = { 'vladimir-cathedral': cathedral, 'vladimir-bell-tower': tower, 'vladimir-chapels': chapels };
const out = {};

beforeAll(async () => {
  for (const id of Object.keys(MODELS)) {
    out[id] = {};
    for (const lod of LODS) out[id][lod] = await buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: lod === 'near' });
  }
}, 60000);

/** Highest vertex within `r` metres of an axis. */
function topAt(res, x, z, r) {
  const p = res.main.attributes.position;
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - x, p[i + 2] - z) < r) y = Math.max(y, p[i + 1]);
  return y;
}

/** The widest radius about an axis between two heights. */
function radiusAt(res, x, z, y0, y1, max) {
  const p = res.main.attributes.position;
  let best = 0;
  for (let i = 0; i < p.length; i += 3) {
    const d = Math.hypot(p[i] - x, p[i + 2] - z);
    if (p[i + 1] >= y0 && p[i + 1] <= y1 && d < max) best = Math.max(best, d);
  }
  return best;
}

describe('vladimir-cathedral', () => {
  it('has five domes: four corner towers under the central one', () => {
    expect(cathedral.TOWERS.length).toBe(4);
    for (const lod of LODS) {
      const r = out['vladimir-cathedral'][lod];
      const main = topAt(r, 0, 0, 1);
      expect(main).toBeGreaterThan(cathedral.Y.lantern);
      for (const [x, z] of cathedral.TOWERS) {
        const y = topAt(r, x, z, 1);
        expect(y).toBeGreaterThan(cathedral.Y.tower + 3);
        expect(y).toBeLessThan(main - 5);
      }
    }
  });

  it('is baroque and not one box: the walls stay inside the mapped footprint and touch it on every side', async () => {
    const o = outlineOf(frameOf(cathedral.meta, CONST), await loadSidecar('spb', 'vladimir-cathedral'), cathedral.OSM_ID);
    const b = out['vladimir-cathedral'].near.bounds;
    for (const d of [o.bounds.minX - b[0], o.bounds.minZ - b[2], b[3] - o.bounds.maxX, b[5] - o.bounds.maxZ]) {
      expect(d).toBeGreaterThan(-0.5);
      expect(d).toBeLessThan(1.8);
    }
  });
});

describe('vladimir-bell-tower', () => {
  it('steps in from tier to tier and ends in a dome', () => {
    for (const lod of LODS) {
      const r = out['vladimir-bell-tower'][lod], { Y } = tower;
      const ground = radiusAt(r, 0, 0, 0, Y.ground, 20), upper = radiusAt(r, 0, 0, Y.attic + 0.2, Y.c3 + 0.01, 20), dome = radiusAt(r, 0, 0, Y.drum + 1, Y.dome, 20);
      expect(ground).toBeGreaterThan(8.6);
      expect(upper).toBeLessThan(6.6);
      expect(dome).toBeLessThan(upper);
      expect(topAt(r, 0, 0, 1)).toBeCloseTo(tower.Y.cross, 0);
    }
  });
});

describe('vladimir-chapels', () => {
  it('stand on the two mapped outlines', async () => {
    const side = await loadSidecar('spb', 'vladimir-chapels');
    chapels.OSM_IDS.forEach((id, i) => {
      const { bounds: b } = outlineOf(frameOf(chapels.meta, CONST), side, id);
      expect((b.minX + b.maxX) / 2).toBeCloseTo(chapels.CHAPELS[i].x, 0);
      expect((b.minZ + b.maxZ) / 2).toBeCloseTo(chapels.CHAPELS[i].z, 0);
    });
  });
});

describe('all three', () => {
  it('stay in their budgets, without NaN, at one height on every level', () => {
    for (const [id, m] of Object.entries(MODELS)) {
      const { near, mid, far } = out[id];
      expect(near.tris).toBeLessThan(150000);
      expect(mid.tris).toBeLessThan(near.tris / 4);
      expect(far.tris).toBeLessThan(2500);
      for (const r of [near, mid, far]) {
        expect(r.main.attributes.position.every(Number.isFinite)).toBe(true);
        expect(r.bounds[4]).toBeCloseTo(near.bounds[4], 0);
        expect(r.bounds[4]).toBeLessThan(m.meta.height + 1);
      }
      expect(near.collision).toBeTruthy();
    }
  });

  it('have their cards, the same in the source and in the baked copy', () => {
    const src = readFileSync(new URL('../cities/spb/landmarks-info.json', import.meta.url), 'utf8');
    expect(readFileSync(new URL('../public/data/spb/landmarks-info.json', import.meta.url), 'utf8')).toBe(src);
    const cards = JSON.parse(src);
    expect(cards['vladimir-cathedral'].style).toBe('барокко');
    expect(cards['vladimir-bell-tower'].osm).toEqual([tower.OSM_ID]);
  });
});
