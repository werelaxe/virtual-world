import { describe, it, expect, vi } from 'vitest';
import { YARD_MODELS, Y, buildYardModels } from '../src/world/yards/models.js';
import { placeYards } from '../src/world/yards/place.js';
import { facadeZones } from '../src/world/facade/zones.js';
import { cableBoxOn } from '../src/world/facade/wear.js';
import { drainpipeFeet } from '../src/world/geom/roofscape.js';
import { STRIDE, I } from '../src/world/props/kinds.js';
import yardsSystem from '../src/world/yards.js';

const T = 250;
const sq = (x0, y0, x1, y1) => [x0 * 100, y0 * 100, x1 * 100, y0 * 100, x1 * 100, y1 * 100, x0 * 100, y1 * 100];

/** A closed block: four wings of 12 m round a yard of 46 x 36 m, an arch in the south wing, a playground, a lawn and a drive. */
function block(o = {}) {
  const ring = sq(60, 60, 130, 120);
  const hole = sq(72, 72, 118, 108);
  // holes run the other way round
  const inner = [];
  for (let k = hole.length - 2; k >= 0; k -= 2) inner.push(hole[k], hole[k + 1]);
  return {
    v: 1,
    i: 3,
    j: 4,
    land: [[sq(0, 0, T, T)]],
    water: [],
    road: [],
    buildings: [{ id: 4712, p: [ring, inner], wf: [[2, 2, 2, 2], [0, 0, 0, 0]], h: 18, lv: 5, ar: 'eclectic', yr: 1880, k: 'apartments', rs: 'gabled', en: [[8000, 7200], [11800, 9000], [9500, 10800]], ...(o.building || {}) }],
    areas: [{ k: 'playground', p: [sq(76, 92, 90, 104)] }, { k: 'grass', p: [sq(98, 92, 112, 103)] }],
    ways: [{ id: 5, k: 'service', w: 3, pl: [9500, 7300, 9500, 9000] }],
    trees: [],
    props: [],
    barriers: [],
  };
}

const place = (tile, o = {}) => placeYards(tile, { i: tile.i, j: tile.j, tileSize: T, density: 1, facade: facadeZones(tile, {}), ...o });

function list(res) {
  const out = [];
  for (let k = 0; k < res.models.length; k++) {
    const r = k * STRIDE;
    const at = (f) => res.inst[r + f];
    out.push({ id: YARD_MODELS[res.models[k]].id, x: at(I.X), y: -at(I.Z), h: at(I.Y), yaw: at(I.YAW), sx: at(I.SX), sy: at(I.SY) });
  }
  return out;
}

describe('yards: models', () => {
  const models = buildYardModels();

  it('are finite, light, and stand on their origin', () => {
    expect(models.length).toBe(YARD_MODELS.length);
    models.forEach((m, k) => {
      const { id } = YARD_MODELS[k];
      expect(m.triangles, id).toBeGreaterThan(0);
      expect(m.triangles, id).toBeLessThan(700);
      for (const v of m.attributes.position) if (!Number.isFinite(v)) throw new Error(`${id}: ${v}`);
      for (const v of m.attributes.aAux) if (!Number.isFinite(v)) throw new Error(`${id}: aAux ${v}`);
      if (!YARD_MODELS[k].wall) expect(m.bounds[1], id).toBeGreaterThan(-0.05);
    });
  });

  it('what hangs on a wall stays before it', () => {
    for (const id of ['canopy_sheet', 'canopy_gable', 'canopy_slab', 'notice', 'papers', 'cellar_win', 'cellar_pit', 'cellar_hood', 'food_box', 'washing']) {
      expect(models[Y[id]].bounds[2], id).toBeGreaterThan(-0.03);
    }
  });
});

describe('yards: placement', () => {
  const tile = block();
  const res = place(tile);
  const items = list(res);
  const zones = facadeZones(block(), {});
  const court = zones.walls.filter((w) => w.kind === 'court');

  it('is the same every time and has no broken number', () => {
    const again = place(block());
    expect(Array.from(again.models)).toEqual(Array.from(res.models));
    expect(Array.from(again.inst)).toEqual(Array.from(res.inst));
    expect(Array.from(again.segs)).toEqual(Array.from(res.segs));
    for (const a of [res.inst, res.segs]) for (const v of a) if (!Number.isFinite(v)) throw new Error(String(v));
  });

  it('dresses the doors, the walls and the ground of the yard', () => {
    expect(court.length).toBeGreaterThanOrEqual(4);
    const c = res.stats.counts;
    for (const k of ['canopies', 'gas', 'feet', 'weeds', 'play']) expect(c[k], k).toBeGreaterThan(0);
  });

  it('puts nothing outside the yard: the streets round the block stay as they are', () => {
    for (const q of items) {
      expect(q.x, q.id).toBeGreaterThan(71.5);
      expect(q.x, q.id).toBeLessThan(118.5);
      expect(q.y, q.id).toBeGreaterThan(71.5);
      expect(q.y, q.id).toBeLessThan(108.5);
    }
  });

  it('keeps the doors, the arches and the windows free', () => {
    const solid = new Set(['bench', 'urn', 'bicycle', 'cat', 'cellar_hood', 'cellar_hatch', 'cellar_pit', 'gas_box']);
    const flat = { notice: [0.36, 0, 0.8], cellar_win: [0.5, 0, 0.45] };
    let seen = 0;
    for (const q of items) {
      for (const w of court) {
        const dx = q.x - w.a[0];
        const dy = q.y - w.a[1];
        const u = dx * w.dir[0] + dy * w.dir[1];
        const d = dx * w.normal[0] + dy * w.normal[1];
        if (u < 0 || u > w.L || d < -0.05 || d > 0.6) continue;
        if (solid.has(q.id)) {
          seen++;
          for (const g of w.ground) if (g.type !== 'window') expect(u > g.u0 && u < g.u1, `${q.id} before a ${g.type}`).toBe(false);
        }
        if (q.id === 'food_box') for (const f of w.floors) if (f.win) expect(q.h + 0.15 < f.win.y1 && q.h + 0.85 > f.win.y0, 'a larder box over a window').toBe(false);
        if (flat[q.id]) {
          seen++;
          const [half, y0, y1] = flat[q.id];
          expect(w.isFree(u - half, u + half, q.h + 0.15 + y0, q.h + 0.15 + y1), q.id).toBe(true);
        }
      }
    }
    expect(seen).toBeGreaterThan(3);
  });

  it('hangs no papers and no notice board over the cable boxes of the wall', () => {
    let boxes = 0;
    for (const w of court) {
      let x = 0;
      for (const g of [...w.ground, { u0: w.L, u1: w.L }]) {
        const b = g.u0 > x ? cableBoxOn(w.vp.seed, x, g.u0) : null;
        x = Math.max(x, g.u1);
        if (!b) continue;
        boxes++;
        for (const q of items) {
          if (q.id !== 'notice' && q.id !== 'papers') continue;
          const u = (q.x - w.a[0]) * w.dir[0] + (q.y - w.a[1]) * w.dir[1];
          const d = (q.x - w.a[0]) * w.normal[0] + (q.y - w.a[1]) * w.normal[1];
          if (Math.abs(d) < 0.3) expect(u + 0.2 < b.x0 || u - 0.15 > b.x1, q.id).toBe(true);
        }
      }
    }
    expect(boxes).toBeGreaterThan(0);
  });

  it('keeps the drive clear', () => {
    const ground = new Set(['bench', 'urn', 'bicycle', 'cat', 'tyre', 'carpet', 'fence', 'swing', 'slide', 'sandbox', 'spring', 'carousel']);
    for (const q of items) if (ground.has(q.id) && q.y < 90) expect(Math.abs(q.x - 95), q.id).toBeGreaterThan(1.4);
  });

  it('puts the play equipment on the playground and the fence round the lawn', () => {
    const play = items.filter((q) => ['swing', 'slide', 'sandbox', 'spring', 'carousel'].includes(q.id));
    expect(play.length).toBeGreaterThan(1);
    for (const q of play) expect(q.x > 76 && q.x < 90 && q.y > 92 && q.y < 104, q.id).toBe(true);
    for (const q of items.filter((p) => p.id === 'fence')) expect(q.x > 97.5 && q.x < 112.5 && q.y > 91.5 && q.y < 103.5).toBe(true);
  });

  it('puts a stain and a streak under every drainpipe of the yard', () => {
    const vps = new Set(court.map((w) => w.vp));
    const feet = drainpipeFeet(block(), vps).filter((f) => !f.street);
    expect(feet.length).toBeGreaterThan(0);
    const stains = items.filter((q) => q.id === 'stain');
    expect(stains.length).toBeGreaterThan(0);
    expect(stains.length).toBeLessThanOrEqual(feet.length);
    for (const s of stains) expect(Math.min(...feet.map((f) => Math.hypot(f.x - s.x, f.y - s.y)))).toBeLessThan(2.2);
  });

  it('honours the density: none at 0, fewer at 0.4', () => {
    expect(place(block(), { density: 0 }).models.length).toBe(0);
    const some = place(block(), { density: 0.4 }).models.length;
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(res.models.length * 0.75);
  });

  it('leaves the clear zone of a landmark model empty', () => {
    expect(place(block(), { inZone: () => true }).models.length).toBe(0);
  });

  it('copes with a tile without houses', () => {
    const bare = { ...block(), buildings: [] };
    const r = placeYards(bare, { i: 3, j: 4, tileSize: T, density: 1, facade: null });
    expect(r.stats.walls).toBe(0);
  });
});

describe('yards: system', () => {
  it('declares its distance, density and shadows and follows them', async () => {
    const defined = {};
    const values = {};
    let handler = null;
    const layers = [];
    const calls = [];
    const ctx = {
      scene: { add: vi.fn() },
      settings: {
        define: (s) => {
          defined[s.key] = s;
          values[s.key] = s.default;
        },
        get: (k) => values[k],
      },
      events: { on: (name, fn) => ((handler = fn), () => {}) },
      city: { id: 'spb', tileSize: T, curbHeight: 0.15, style: {} },
      env: { uniforms: {}, dayOfYear: 172 },
      camera: { position: { x: 0, y: 2, z: 0 } },
      workers: {
        broadcast: async (n) => calls.push(n),
        call: async (n) => (n === 'yards.models' ? buildYardModels() : { inst: new Float32Array(STRIDE), models: Uint16Array.of(Y.bench), faces: new Float32Array(0), segs: new Float32Array(0), stats: { counts: {}, ms: 1 } }),
      },
      world: { tiles: { registerLayer: (l) => (layers.push(l), () => {}), query: { addSolids: vi.fn(), removeSolids: vi.fn() } }, ground: { heightAt: () => 0.15, isLoaded: () => true } },
    };
    await yardsSystem.init(ctx);
    expect(Object.keys(defined).sort()).toEqual(['yards.density', 'yards.distance', 'yards.shadows']);
    for (const s of Object.values(defined)) {
      expect(Object.keys(s.presets)).toEqual(['low', 'medium', 'high', 'ultra']);
      expect(s.label).toMatch(/[а-я]/i);
    }
    const tile = { i: 0, j: 0, bytes: new Uint8Array(2), objects: new Map() };
    const obj = await layers[0].build(tile, 'near', { priority: 0 });
    tile.objects.set('yards', obj);
    yardsSystem.update(0.1, ctx);
    yardsSystem.update(0.1, ctx);
    expect(ctx.world.yards.stats().instances).toBe(1);
    // the same tile is not laid out twice, a new density lays it out again
    expect(await layers[0].build(tile, 'near', { priority: 0 })).toBe(obj);
    values['yards.density'] = 0.4;
    handler({ key: 'yards.density', value: 0.4 });
    expect(layers.length).toBe(2);
    expect(await layers[1].build(tile, 'near', { priority: 0 })).not.toBe(obj);
    // nothing is drawn beyond the distance
    values['yards.distance'] = 40;
    handler({ key: 'yards.distance', value: 40 });
    ctx.camera.position.x = 300;
    yardsSystem.update(1, ctx);
    expect(ctx.world.yards.stats().instances).toBe(0);
    yardsSystem.dispose();
    expect(ctx.world.yards).toBeUndefined();
  });
});
