/**
 * Stair wells of the pedestrian underpasses: found from the mapped wall round a blind flight of steps, cut into
 * the ground, walked down by the ground lookup, and dressed with a parapet, stairs and a lit doorway.
 */
import { describe, it, expect } from 'vitest';
import { tileWells, wellRows, wellHeight, wellHit, stairDrop, WELL_DEPTH, WELL_WALL } from '../src/world/roads/wells.js';
import { placeBarriers } from '../src/world/barriers/place.js';
import { BMODEL } from '../src/world/barriers/models.js';
import { buildTerrain } from '../src/world/geom/terrain.js';

const box = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
/** A U of low wall, open to the north, 4 m wide and 9 m long, with steps that end blind at its foot. */
const tile = (extra = {}) => ({
  barriers: [{ k: 'wall', h: 1, pl: [10000, 11000, 10000, 10100, 10400, 10100, 10400, 11000] }],
  ways: [{ k: 'steps', id: 5, w: 3, pl: [10200, 11500, 10200, 10200] }],
  land: [[box(0, 0, 25000, 25000)]],
  roads: [],
  areas: [],
  water: [],
  buildings: [],
  props: [],
  ...extra,
});

describe('stair wells of the underpasses', () => {
  it('finds the wall round blind steps and nothing else', () => {
    const [w, ...rest] = tileWells(tile());
    expect(rest.length).toBe(0);
    expect([w.x, w.y]).toEqual([102, 110]);
    expect(w.dx).toBeCloseTo(0);
    expect(w.dy).toBeCloseTo(-1);
    expect(w.half).toBeCloseTo(2 - WELL_WALL);
    expect(w.L).toBeCloseTo(9 - WELL_WALL);
    expect(w.walls.length).toBe(1);
    // steps that lead on somewhere are not an underpass
    const on = tile();
    on.ways.push({ k: 'footway', id: 6, w: 2, pl: [10200, 10200, 10200, 9000] });
    expect(tileWells(on).length).toBe(0);
    // nor is a yard wall with no steps, or a high one
    expect(tileWells(tile({ ways: [] })).length).toBe(0);
    expect(tileWells(tile({ barriers: [{ ...tile().barriers[0], h: 2.4 }] })).length).toBe(0);
  });

  it('goes down step by step to the doors', () => {
    const rows = wellRows(tileWells(tile()));
    const curb = 0.15;
    expect(wellHeight(rows, 102, 110.5, curb)).toBeNaN();
    expect(wellHeight(rows, 98, 105, curb)).toBeNaN();
    let last = curb;
    for (let y = 109.95; y > 101.3; y -= 0.05) {
      const h = wellHeight(rows, 102, y, curb);
      expect(h).toBeLessThanOrEqual(last + 1e-6);
      expect(last - h).toBeLessThan(0.16); // one riser at a time: the player can walk it
      last = h;
    }
    expect(last).toBeCloseTo(curb - WELL_DEPTH);
    expect(wellHit.left).toBeLessThan(0.2);
    expect(stairDrop(0, 0.32, 1.4)).toBeCloseTo(0.15);
  });

  it('cuts the hole and gives it a parapet, stairs and a door', () => {
    const t = buildTerrain(tile(), { lod: 'near', tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 });
    expect(t.query.wells.length).toBeGreaterThan(0);
    const res = placeBarriers(tile(), { i: 0, j: 0, tileSize: 250 });
    expect(res.stats.counts.well).toBe(1);
    // the mapped wall itself is not built as well
    expect(res.stats.counts.wall || 0).toBe(0);
    const n = (id) => [...res.models].filter((m) => m === BMODEL[id]).length;
    expect(n('well_step')).toBe(18);
    expect(n('well_door')).toBe(1);
    expect(n('well_post')).toBe(2);
  });
});
