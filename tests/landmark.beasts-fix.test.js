/**
 * What the review of the beasts asked for: the bronzes and reliefs of the monuments are baked and in use, the houses and stairs
 * the beasts guard are there, and the river is not edged with sand where it has granite.
 */
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { buildLandmark } from '../src/world/landmark/build.js';
import { frameOf, toWorld } from '../src/world/landmark/frame.js';
import { basinsOf, carveTile, setBasins } from '../src/world/landmark/basin.js';
import { bankStretches } from '../src/world/embankments/build.js';
import { isBeach, WALL, RAIL } from '../src/world/embankments/rules.js';
import { decodeVwz } from '../src/core/vwz.js';
import { createKit } from '../src/world/landmark/kit/index.js';
import * as beast from '../src/world/landmark/kit/beast/api.js';

vi.setConfig({ testTimeout: 120000 });

const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const DIR = new URL('../src/cities/spb/landmarks/', import.meta.url);
const model = (id, lod, o = {}) => buildLandmark({ city: 'spb', id, lod, constants: CONST, collision: false, ...o });
const T = 250;

/** The baked tile round a point in planar metres, with its key. */
async function tileAt(e, n) {
  const root = new URL('../public/data/spb/', import.meta.url), i = Math.floor(e / T), j = Math.floor(n / T), key = `${i}_${j}`;
  const C = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8')).chunkTiles || 4, head = `${Math.floor(i / C)}_${Math.floor(j / C)}.`;
  const b = readFileSync(new URL(`chunks/${readdirSync(new URL('chunks/', root)).find((f) => f.startsWith(head))}`, root));
  const chunk = await decodeVwz(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  return { key, i, j, tile: chunk.tiles[key] };
}

describe('the bronzes and the reliefs', () => {
  it('stand in their models at every level, and the kit stands in when a file is missing', async () => {
    for (const [id, near] of [['alexander-column', 300000], ['alexander-column-reliefs', 300000], ['singer', 300000], ['rumyantsev-obelisk', 120000]]) {
      const tris = {};
      for (const lod of ['near', 'mid', 'far']) {
        const r = await model(id, lod);
        expect(r.missing, `${id} ${lod}`).toEqual([]);
        for (const v of r.main.attributes.position) if (!Number.isFinite(v)) throw new Error(`${id} ${lod}: number`);
        tris[lod] = r.tris;
      }
      expect(tris.near, id).toBeLessThan(near);
      expect(tris.mid, `${id} mid`).toBeLessThan(tris.near * 0.2);
      expect(tris.far, `${id} far`).toBeLessThan(2500);
      const bare = await model(id, 'near', { read: () => Promise.reject(new Error('offline')) });
      expect(bare.missing.length, `${id}: files`).toBeGreaterThan(0);
      expect(bare.tris, `${id} without files`).toBeGreaterThan(500);
    }
  });

  it('the pedestal of the column is brown to the bottom of its folds: no verdigris, but only where a model asks for it', async () => {
    const { Finish } = await import('../src/world/landmark/kit/figure/mesh.js');
    const greenest = (brown) => {
      const k = createKit(), g = k.geo({ lod: 'near', quality: 1, seed: 1 });
      g.mat(k.mat(k.KIND.bronze, '#8A7F70'));
      const F = new Finish(g, 1);
      F.brown = brown;
      let most = -Infinity;
      for (let i = 0; i < 60; i++) {
        F.vert([i * 0.13, 0, 0], [0, 0, 1], i / 59);
        const c = g.col.subarray((g.nv - 1) * 4, g.nv * 4);
        most = Math.max(most, c[1] - c[0]);
      }
      return most;
    };
    expect(greenest(true)).toBeLessThanOrEqual(0);
    expect(greenest(false)).toBeGreaterThan(5);
  });

  it('every baked bronze has all its levels within the numbers of its recipe', () => {
    const dir = new URL('eagles/', DIR), names = readdirSync(dir).filter((f) => f.endsWith('.sculpt.json')).map((f) => f.split('.')[0]);
    expect(names.sort()).toEqual(['column-eagle', 'rumyantsev-eagle', 'singer-eagle', 'trinity-arms', 'trinity-eagle', 'trinity-prow']);
    for (const n of names) {
      for (const l of ['near.vws', 'lite.vws', 'mid.vws', 'far.js']) expect(existsSync(new URL(`${n}.${l}`, dir)), `${n}.${l}`).toBe(true);
      const { levels } = JSON.parse(readFileSync(new URL(`${n}.sculpt.json`, dir), 'utf8'));
      expect(levels.near).toBeLessThanOrEqual(60000);
      expect(levels.far).toBeLessThanOrEqual(1000);
    }
  });

  it('the obelisk of Trinity Bridge is ready for its bridge', async () => {
    const o = await import('../src/cities/spb/landmarks/trinity-bridge/obelisk.js');
    const k = createKit(), tris = {};
    for (const lod of ['near', 'mid', 'far']) {
      const g = k.geo({ lod, quality: 1 });
      o.obelisk(g, k, { lod, quality: 1, sculpt: () => null });
      tris[lod] = g.ni / 3;
      let top = 0;
      for (let i = 0; i < g.nv; i++) top = Math.max(top, g.pos[i * 3 + 1]);
      expect(top, lod).toBeGreaterThan(12.5);
      expect(top, lod).toBeLessThan(o.OBELISK.top + 0.3);
    }
    expect(tris.mid).toBeLessThan(tris.near);
    expect(tris.far).toBeLessThan(900);
  });

  it('the eagle of the kit has feathers a walker can tell apart, at a bounded price', () => {
    const k = createKit(), run = (o) => { const g = k.geo({ lod: 'near', quality: 1 }); g.mat(k.M.bronze); beast.eagle(g, o); return g; };
    const big = run({ h: 1.4, heads: 2, detail: 'high' }), tiny = run({ h: 0.3, heads: 2 });
    expect(big.ni / 3).toBeGreaterThan(4000);
    expect(big.ni / 3).toBeLessThan(16000);
    expect(tiny.ni / 3).toBeLessThan(260);
    for (let i = 0; i < big.nv; i++) expect(Math.abs(Math.hypot(big.nrm[i * 3], big.nrm[i * 3 + 1], big.nrm[i * 3 + 2]) - 1)).toBeLessThan(1e-3);
  });
});

describe('what the beasts guard', () => {
  it('the house of the lions stands on its outline behind them', async () => {
    const { meta } = await import('../src/cities/spb/landmarks/lobanov-house.js');
    const lions = await import('../src/cities/spb/landmarks/lobanov-lions.js');
    expect(meta.replaces).toEqual([-3077276]);
    expect(Math.hypot(meta.at.e - lions.meta.at.e, meta.at.n - lions.meta.at.n)).toBeLessThan(6);
    const tris = {};
    for (const lod of ['near', 'mid', 'far']) tris[lod] = (await model('lobanov-house', lod)).tris;
    expect(tris.near).toBeLessThan(300000);
    expect(tris.mid).toBeLessThan(tris.near * 0.2);
    expect(tris.far).toBeLessThan(2500);
  });

  it('the stair of the Palace Pier goes down to the water step by step', async () => {
    const { STAIR, stairCollision } = await import('../src/cities/spb/landmarks/palace-pier/stair.js');
    const floors = [];
    stairCollision({ floor: (r, y) => floors.push({ z0: r[0][1], z1: r[2][1], y }), wall() { return this; }, box() { return this; } });
    floors.sort((a, b) => a.z0 - b.z0);
    let z = STAIR.z0, y = 0;
    for (const f of floors) {
      expect(f.z0).toBeCloseTo(z, 5); // no gap to fall through
      expect(y - f.y).toBeGreaterThan(0);
      expect(y - f.y).toBeLessThan(0.21); // a step, not a drop
      z = f.z1;
      y = f.y;
    }
    expect(y).toBeLessThan(-2.5);
    expect(z).toBeGreaterThan(STAIR.nose);
  });
});

describe('basins', () => {
  const square = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
  const area = (polys) => polys.reduce((s, p) => s + p.reduce((q, r) => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return q + a / 2; }, 0), 0) / 1e4;

  it('turn the land inside them into the river, and only there', () => {
    setBasins({ tileSize: T, basins: [{ ring: [[300, 40], [320, 40], [320, 60], [300, 60]] }] });
    const tile = { land: [[square(0, 0, 25000, 5500)]], water: [{ k: 'river', name: 'Нева', p: [square(0, 5500, 25000, 25000)] }], areas: [{ k: 'pier', p: [square(5000, 4000, 7000, 5500)] }, { k: 'grass', p: [square(0, 0, 1000, 1000)] }], roads: [] };
    carveTile(tile, '1_0');
    expect(area(tile.land)).toBeCloseTo(250 * 55 - 20 * 15, 1);
    expect(tile.water).toHaveLength(1);
    expect(tile.water[0].name).toBe('Нева');
    expect(area([tile.water[0].p])).toBeCloseTo(250 * 195 + 20 * 15, 1);
    expect(tile.areas.map((a) => a.k)).toEqual(['grass']);
    expect(tile.basins).toHaveLength(1);
    // the embankment draws nothing round the opening
    const { stretches } = bankStretches({ ...tile, barriers: [], bridges: [] }, { i: 1, j: 0, tileSize: T });
    for (const s of stretches) {
      for (let q = 0; q + 3 < s.pts.length; q += 2) {
        const x = (s.pts[q] + s.pts[q + 2]) / 2, y = (s.pts[q + 1] + s.pts[q + 3]) / 2;
        if (x > 49.9 && x < 70.1 && y < 54.9) expect([s.wall, s.rail, !!s.parapet]).toEqual([WALL.NONE, RAIL.NONE, false]);
      }
    }
    // another tile is left alone
    const other = { land: [[square(0, 0, 25000, 25000)]] };
    expect(carveTile(other, '0_0')).toEqual({ land: [[square(0, 0, 25000, 25000)]] });
    setBasins(null);
  });

  it('come out of the frame of the model where its walls stand', async () => {
    const { meta } = await import('../src/cities/spb/landmarks/palace-pier-lions.js');
    const f = frameOf(meta, CONST), [{ ring }] = basinsOf(meta, f);
    meta.basin[0].forEach(([x, z], i) => {
      const w = toWorld(f, x, z);
      expect(ring[i][0]).toBeCloseTo(w[0], 6);
      expect(ring[i][1]).toBeCloseTo(-w[1], 6);
    });
  });
});

describe('sand', () => {
  it('lies on the beach of the fortress and the gulf, not on the embankments', () => {
    expect(isBeach('Нева', 'river', 60, 1050)).toBe(true);
    expect(isBeach('Финский залив', 'sea', -9000, 0)).toBe(true);
    expect(isBeach('Малая Невка', 'river', -1500, 4500)).toBe(false);
    expect(isBeach('Нева', 'river', 5200, 1300)).toBe(false);
  });

  it('has gone from the landings the sphinxes guard: granite stands in the water there', async () => {
    for (const id of ['malaya-nevka-sphinxes', 'bezborodko-pier']) {
      const { meta } = await import(`../src/cities/spb/landmarks/${id}.js`), f = frameOf(meta, CONST);
      // the bank before the model
      const [x, z] = toWorld(f, 0, 6), { i, j, tile } = await tileAt(x, -z);
      const near = bankStretches(tile, { i, j, tileSize: T }).stretches.filter((s) => {
        for (let q = 0; q < s.pts.length; q += 2) if (Math.hypot(s.pts[q] + i * T - f.x, -(s.pts[q + 1] + j * T) - f.z) < 25) return true;
        return false;
      });
      expect(near.length, id).toBeGreaterThan(0);
      for (const s of near) expect(s.sand, id).toBe(false);
      expect(near.some((s) => (s.wall === WALL.CANAL || s.wall === WALL.NEVA) && s.rail === RAIL.NONE), `${id}: a stone landing`).toBe(true);
    }
  });
});

/** A context for the landmark system on node (as in landmark.system.test.js) with the given workers. */
async function systemCtx(workers) {
  const [{ Scene, PerspectiveCamera }, { Settings }, { Env }, { QueryStore }, { Collision }, { default: system }] = await Promise.all([
    import('three'), import('../src/core/settings.js'), import('../src/core/env.js'), import('../src/world/query.js'), import('../src/world/collision.js'), import('../src/world/landmarks.js'),
  ]);
  const query = new QueryStore(T);
  let open = 0;
  const busy = { begin: () => ++open, end: () => void open--, track: (p) => (open++, Promise.resolve(p).finally(() => open--)), get count() { return open; } };
  const ctx = {
    city: { id: 'spb', ...CONST, tileSize: T }, settings: new Settings({ persist: false, preset: 'high' }), env: new Env(), scene: new Scene(), camera: new PerspectiveCamera(60, 16 / 9, 0.2, 25000),
    workers, world: { tiles: { query }, collision: new Collision(query) }, engine: { busy, systems: { isReady: () => false } }, params: { raw: {} },
  };
  return { ctx, system };
}

describe('the reliefs of the column in the city', () => {
  it('are drawn in full before a walker at the fence, whatever side he stands on', async () => {
    const { WorkerPool } = await import('../src/core/workers.js');
    const { ctx, system } = await systemCtx(new WorkerPool({ inline: true }));
    const look = (x, z, tx, tz) => {
      ctx.camera.position.set(x, 1.85, z);
      ctx.camera.rotation.set(0.35, Math.atan2(x - tx, z - tz), 0, 'YXZ');
      ctx.camera.updateMatrixWorld(true);
    };
    look(0, 5000, 0, 6000);
    await system.init(ctx);
    const api = ctx.world.landmarks, col = api.get('alexander-column');
    for (const [dx, dz] of [[-14.8, -6.5], [13, 9]]) {
      look(col.x + dx, col.z + dz, col.x, col.z);
      for (let i = 0; i < 400; i++) {
        system.update(0.1, ctx);
        await new Promise((r) => setTimeout(r, 0));
        if (i > 40 && !ctx.workers.pending && !ctx.engine.busy.count) break;
      }
      const r = api.get('alexander-column-reliefs');
      expect(r.occluded, `${dx}`).toBe(false);
      expect(r.shown, `${dx}`).toBe('near');
      expect(api.get('alexander-column').shown).toBe('near');
    }
    system.dispose();
  });
});

describe('one of a pair of statues at arm\'s length', () => {
  it('is drawn in full, though the palaces round it have taken the budget and the middle of the pair is behind the walker', async () => {
    const { WorkerPool } = await import('../src/core/workers.js');
    const { ctx, system } = await systemCtx(new WorkerPool({ inline: true }));
    ctx.camera.fov = 70;
    ctx.camera.updateProjectionMatrix();
    const look = (x, y, z, yaw, pitch) => {
      ctx.camera.position.set(x, y, z);
      ctx.camera.rotation.set((pitch * Math.PI) / 180, (-yaw * Math.PI) / 180, 0, 'YXZ');
      ctx.camera.updateMatrixWorld(true);
    };
    // until the model is drawn in full (its files come when they come), then a while longer: it has to stay so
    const full = async (id) => {
      let kept = 0;
      for (let i = 0; i < 1500 && kept < 40; i++) {
        system.update(0.1, ctx);
        await new Promise((r) => setTimeout(r, kept ? 0 : 2));
        kept = ctx.world.landmarks.get(id).shown === 'near' ? kept + 1 : 0;
      }
      return kept === 40;
    };
    look(0, 1.7, 5000, 180, 0);
    await system.init(ctx);
    // across Palace Square, then to the pier: beside the western lion, the eastern one and the axis behind the shoulder
    look(-120, 1.7, -30, 100, 5);
    expect(await full('general-staff')).toBe(true);
    look(-375.48, 4.75, -104.61, 88, -7.2);
    expect(await full('palace-pier-lions')).toBe(true);
    system.dispose();
  });
});

describe('a slow start', () => {
  it('tells the tiles what the models replace and open before the levels are built, and again when a model drops out', async () => {
    const told = [];
    let builds = 0;
    const { ctx, system } = await systemCtx({
      pending: 0,
      broadcast: async (name, args) => void told.push({ name, args, builds }),
      call: (name) => (name === 'landmark.build' ? (builds++, Promise.reject(new Error('no level'))) : Promise.resolve(null)),
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await system.init(ctx);
    } finally {
      warn.mockRestore();
    }
    expect(told.map((t) => t.name)).toEqual(['landmark.setup', 'landmark.setup']);
    expect(told[0].builds).toBe(0);
    expect(told[0].args.basins.length).toBeGreaterThan(0);
    expect(told[0].args.replaced.length).toBeGreaterThan(100);
    // no level at all: every building of the map stays, and so does the ground
    expect(builds).toBeGreaterThan(50);
    expect(told[1].args).toMatchObject({ replaced: [], zones: [], basins: [] });
    system.dispose();
  });
});
