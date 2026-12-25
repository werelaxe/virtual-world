import { describe, it, expect } from 'vitest';
import { BARRIER_MODELS, BMODEL, buildBarrierModels } from '../src/world/barriers/models.js';
import { CARD, CARD_PERIOD, cardV } from '../src/world/barriers/cards.js';
import { classify, freeIntervals, placeBarriers, FAMILY } from '../src/world/barriers/place.js';
import { STRIDE, I, FACE_FLAG } from '../src/world/props/kinds.js';
import { buildItemGrid, pushOutOfSegments } from '../src/world/geom/grid.js';

const T = 250;
const square = (x0, y0, x1, y1) => [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];

function records(res) {
  const out = [];
  for (let k = 0; k < res.models.length; k++) {
    const r = k * STRIDE;
    out.push({ id: BARRIER_MODELS[res.models[k]].id, x: res.inst[r + I.X], h: res.inst[r + I.Y], z: res.inst[r + I.Z], yaw: res.inst[r + I.YAW], sx: res.inst[r + I.SX], sy: res.inst[r + I.SY] });
  }
  return out;
}

/** Can a walker of radius 0.3 get from a to b in small steps (world x/z), pushed out of the solids? */
function walk(segs, a, b) {
  const grid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
  const p = { x: a[0], z: a[1] };
  for (let k = 0; k < 400; k++) {
    const dx = b[0] - p.x;
    const dz = b[1] - p.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.05) break;
    const s = Math.min(0.1, l);
    p.x += (dx / l) * s;
    p.z += (dz / l) * s;
    pushOutOfSegments(grid, segs, p, 0.3, 0.15, 1.9, 0.55);
  }
  return Math.hypot(b[0] - p.x, b[1] - p.z) < 0.2;
}

describe('barriers: models', () => {
  it('builds every bay and post finite, cheap, standing on its origin and running along +x', () => {
    const models = buildBarrierModels();
    expect(models.length).toBe(BARRIER_MODELS.length);
    models.forEach((m, k) => {
      const def = BARRIER_MODELS[k];
      expect(m.triangles, def.id).toBeGreaterThan(0);
      expect(m.triangles, def.id).toBeLessThan(def.detail ? 800 : 200);
      for (const v of m.attributes.position) expect(Number.isFinite(v), def.id).toBe(true);
      if (def.id === 'well_step') {
        // a tread hangs one unit down from its top: the thickness is its scale
        expect([m.bounds[1], m.bounds[4]]).toEqual([-1, 0]);
        return;
      }
      expect(m.bounds[1], def.id).toBeGreaterThan(-0.35);
      // the nominal height is about the real one (the plinth scales with the railing it carries)
      if (def.id !== 'g3_plinth') expect(m.bounds[4], def.id).toBeGreaterThan(def.h * 0.8);
      expect(m.bounds[4], def.id).toBeLessThan(def.h * 1.25);
      if (def.len) {
        expect(m.bounds[0], def.id).toBeGreaterThan(-0.3);
        expect(m.bounds[3], def.id).toBeLessThan(def.len + 0.3);
        expect(m.bounds[3] - m.bounds[0], def.id).toBeGreaterThan(def.len * 0.8);
      }
    });
    for (const f of Object.values(FAMILY)) {
      expect(BMODEL[f.bay]).toBeGreaterThanOrEqual(0);
      if (f.post) expect(BMODEL[f.post]).toBeGreaterThanOrEqual(0);
    }
  });

  it('gives each card its own band of the texture', () => {
    const bands = Object.values(CARD).map((id) => cardV(id));
    for (const [v0, v1] of bands) {
      expect(v0).toBeGreaterThan(v1);
      expect(v0).toBeLessThanOrEqual(1);
      expect(v1).toBeGreaterThanOrEqual(0);
    }
    for (let a = 0; a < bands.length; a++) for (let b = a + 1; b < bands.length; b++) expect(bands[a][1] >= bands[b][0] || bands[b][1] >= bands[a][0]).toBe(true);
    expect(CARD_PERIOD.length).toBe(Object.keys(CARD).length);
  });
});

describe('barriers: what a barrier is', () => {
  const hist = { garden: false, era: 'historic', work: false, build: false, parade: false };
  it('reads the tags first', () => {
    expect(classify({ k: 'wall', t: 'concrete', h: 2.2 }, hist, 0.5).family).toBe('po2');
    expect(classify({ k: 'fence', t: 'chain_link', h: 1.6 }, hist, 0.5).family).toBe('mesh');
    expect(classify({ k: 'fence', t: 'corrugated_metal', h: 2 }, hist, 0.5).family).toBe('sheet');
    expect(classify({ k: 'fence', t: 'wood', h: 1.6 }, hist, 0.5).family).toBe('wood');
    expect(classify({ k: 'wall', t: 'brick', h: 2.2 }, hist, 0.5).family).toBe('brick');
    expect(classify({ k: 'guard_rail', h: 0.75 }, hist, 0.5).family).toBe('guard');
    expect(classify({ k: 'handrail', h: 1 }, hist, 0.5).family).toBe('hand');
    expect(classify({ k: 'chain', h: 0.6 }, hist, 0.5).family).toBe('chain');
    expect(classify({ k: 'retaining_wall', h: 1 }, hist, 0.5).family).toBe('retain');
  });
  it('leaves hedges and embankment parapets to their own systems', () => {
    expect(classify({ k: 'hedge', h: 1.2 }, hist, 0.5)).toBe(null);
    expect(classify({ k: 'fence', h: 1.2, wt: 1 }, hist, 0.5)).toBe(null);
  });
  it('dresses an untagged fence by its surroundings', () => {
    expect(classify({ k: 'fence', h: 1.8 }, { ...hist, garden: true }, 0.5).family).toBe('g3');
    expect(classify({ k: 'fence', t: 'metal', h: 1.8 }, { ...hist, garden: true }, 0.5).family).toBe('g3');
    expect(classify({ k: 'fence', h: 0.5 }, { ...hist, garden: true }, 0.5).family).toBe('lawn');
    expect(classify({ k: 'fence', h: 2 }, { ...hist, build: true }, 0.5).family).toBe('sheet');
    // chain-link stays in the yards of the old town
    expect(classify({ k: 'fence', h: 1.6 }, hist, 0.9).family).toBe('mesh');
    expect(classify({ k: 'fence', h: 1.6 }, { ...hist, street: true }, 0.9).family).toBe('bars');
    expect(classify({ k: 'fence', h: 2 }, { ...hist, era: 'soviet' }, 0.1).family).toBe('po2');
    expect(classify({ k: 'fence', h: 2 }, { ...hist, work: true }, 0.1).family).toBe('po2');
    const gilt = classify({ k: 'fence', h: 1.8 }, { ...hist, garden: true, parade: true }, 0.01);
    expect(gilt.gilt).toBe(true);
  });
  it('subtracts the gates from a line', () => {
    expect(freeIntervals(10, [])).toEqual([[0, 10]]);
    expect(freeIntervals(10, [[4, 6]])).toEqual([
      [0, 4],
      [6, 10],
    ]);
    expect(freeIntervals(10, [[-1, 2], [1, 3], [9.98, 12]])).toEqual([[3, 9.98]]);
  });
});

describe('barriers: layout', () => {
  // a yard fence of welded bars, 10 m along x at y = 50, then turning north for 5 m
  const yard = {
    barriers: [{ k: 'fence', t: 'bars', h: 1.6, pl: [10000, 5000, 11000, 5000, 11000, 5500] }],
  };

  it('lays whole bays along each run with posts at the ends, the corner and between bays', () => {
    const res = placeBarriers(yard, { i: 0, j: 0, tileSize: T });
    const recs = records(res);
    const bays = recs.filter((r) => r.id === 'bars');
    const posts = recs.filter((r) => r.id === 'bars_post');
    expect(bays.length).toBe(4 + 2);
    // the first run: 4 bays of 2.5 m, starting at x = 100, 102.5, ...
    const run = bays.filter((b) => Math.cos(b.yaw) > 0.99).sort((a, b) => a.x - b.x);
    expect(run.map((b) => b.x)).toEqual([100, 102.5, 105, 107.5]);
    for (const b of run) {
      expect(b.sx).toBeCloseTo(1, 5);
      expect(Math.cos(b.yaw)).toBeCloseTo(1, 5);
    }
    // posts: start, 3 between, the corner, 1 between on the short run, the end
    expect(posts.length).toBe(7);
    expect(posts.some((p) => Math.abs(p.x - 110) < 1e-3 && Math.abs(p.z + 50) < 1e-3)).toBe(true);
    // every bay has a far card
    expect(res.faces.length / STRIDE).toBe(6);
    for (let o = 0; o < res.faces.length; o += STRIDE) {
      expect(res.faces[o + 8]).toBe(CARD.BARS);
      expect(res.faces[o + 9] & FACE_FLAG.FAR).toBeTruthy();
    }
  });

  it('stops a walker from either side of a solid fence', () => {
    const res = placeBarriers(yard, { i: 0, j: 0, tileSize: T });
    // tile-local world: x east, z = -north; the fence runs along z = -50 for x in 100..110
    expect(walk(res.segs, [105, -47], [105, -53])).toBe(false);
    expect(walk(res.segs, [105, -53], [105, -47])).toBe(false);
    // around the end it is open
    expect(walk(res.segs, [98, -47], [98, -53])).toBe(true);
    for (let o = 0; o < res.segs.length; o += 6) {
      expect(res.segs[o + 4]).toBe(0);
      expect(res.segs[o + 5]).toBeGreaterThan(1.4);
    }
  });

  it('lets one step over the hoops of a lawn fence', () => {
    const res = placeBarriers({ barriers: [{ k: 'fence', h: 0.45, pl: [10000, 5000, 11000, 5000] }] }, { i: 0, j: 0, tileSize: T });
    const recs = records(res);
    expect(recs.filter((r) => r.id === 'lawn').length).toBe(5);
    expect(res.segs.length).toBe(0);
  });

  it('opens a gate in a garden railing and on a footpath, and closes that of a drive with leaves', () => {
    const fence = { k: 'fence', h: 1.8, pl: [10000, 5000, 12000, 5000] };
    const gate = { k: 'gate', x: 11000, y: 5000, d: 0, w: 3 };
    const garden = placeBarriers({ barriers: [fence], props: [gate], areas: [{ k: 'park', p: [square(90, 30, 130, 49.9)] }], buildings: [] }, { i: 0, j: 0, tileSize: T });
    const g = records(garden);
    const iron = g.filter((r) => r.id === 'g3' || r.id === 'g3_gilt');
    expect(iron.length).toBeGreaterThan(4);
    // no bay crosses the opening 108.5 .. 111.5
    for (const b of iron) {
      const x0 = b.x;
      const x1 = b.x + 2.4 * b.sx;
      expect(x1 <= 108.5 + 1e-3 || x0 >= 111.5 - 1e-3).toBe(true);
    }
    // piers at both sides of the opening
    const piers = g.filter((r) => r.id === 'g3_post').map((r) => r.x);
    expect(piers.some((x) => Math.abs(x - 108.5) < 1e-3)).toBe(true);
    expect(piers.some((x) => Math.abs(x - 111.5) < 1e-3)).toBe(true);
    // the walker passes through the open gate
    expect(walk(garden.segs, [110, -47], [110, -53])).toBe(true);
    expect(walk(garden.segs, [104, -47], [104, -53])).toBe(false);

    const yardRes = placeBarriers({ barriers: [{ ...fence, t: 'bars' }], props: [{ ...gate, w: 4 }] }, { i: 0, j: 0, tileSize: T });
    const y = records(yardRes);
    const leaves = y.filter((r) => r.id === 'bars' && r.x > 108.4 && r.x < 111.5);
    expect(leaves.length).toBeGreaterThan(0);
    expect(walk(yardRes.segs, [110, -47], [110, -53])).toBe(false);
    const wicket = placeBarriers({ barriers: [{ ...fence, t: 'bars' }], props: [{ ...gate, w: 1.6 }] }, { i: 0, j: 0, tileSize: T });
    expect(walk(wicket.segs, [110, -47], [110, -53])).toBe(true);
    // a mapped footpath without a gate gets an opening
    const way = placeBarriers({ barriers: [{ ...fence, t: 'bars' }], ways: [{ k: 'footway', w: 2, pl: [11000, 4000, 11000, 6000] }] }, { i: 0, j: 0, tileSize: T });
    expect(walk(way.segs, [110, -47], [110, -53])).toBe(true);
    expect(walk(way.segs, [104, -47], [104, -53])).toBe(false);
  });

  it('keeps walls to their mapped height and puts piers between pairs of bays', () => {
    const res = placeBarriers({ barriers: [{ k: 'wall', t: 'brick', h: 3.3, pl: [10000, 5000, 11200, 5000] }] }, { i: 0, j: 0, tileSize: T });
    const recs = records(res);
    const bays = recs.filter((r) => r.id === 'brick');
    expect(bays.length).toBe(4);
    for (const b of bays) expect(b.sy * BARRIER_MODELS[BMODEL.brick].h).toBeCloseTo(3.3, 3);
    expect(recs.filter((r) => r.id === 'brick_post').length).toBe(3);
    expect(res.faces.length).toBe(0);
  });

  it('raises a barrier mapped above the ground', () => {
    const res = placeBarriers({ barriers: [{ k: 'fence', t: 'bars', h: 1.1, mh: 6, pl: [10000, 5000, 10500, 5000] }] }, { i: 0, j: 0, tileSize: T });
    for (const r of records(res)) expect(r.h).toBe(6);
    for (let o = 0; o < res.segs.length; o += 6) expect(res.segs[o + 4]).toBe(6);
  });
});
