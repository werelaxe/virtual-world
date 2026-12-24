// The start table of the built site (src/world/landmark/startFormat.js, bakeStart.js, scripts/landmark-start.mjs): it
// must hold for every model exactly what the models themselves give, and the system started from it must be the one
// started from the models, without loading their code.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { gzipSync } from 'node:zlib';
import { Scene, PerspectiveCamera } from 'three';
import { Settings } from '../src/core/settings.js';
import { Env } from '../src/core/env.js';
import { WorkerPool } from '../src/core/workers.js';
import { QueryStore } from '../src/world/query.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { listIds, loadModule } from '../src/world/landmark/registry.js';
import { bakeStart } from '../src/world/landmark/bakeStart.js';
import { encodeStart, openStart } from '../src/world/landmark/startFormat.js';
import { withGrids } from '../src/workers/tasks/landmarkStart.js';
import system from '../src/world/landmarks.js';

const hoisted = vi.hoisted(() => ({ files: {}, loaded: [] }));
vi.mock('virtual:landmark-start', () => ({ default: hoisted.files }));
vi.mock('../src/world/landmark/registry.js', async (original) => {
  const m = await original();
  const load = (city, id) => {
    hoisted.loaded.push(id);
    return m.loadModule(city, id);
  };
  return { ...m, loadModule: load, loadAll: (...a) => (hoisted.loaded.push('ALL'), m.loadAll(...a)) };
});

const CITY = { id: 'spb', origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6, tileSize: 250 };
const TABLE_URL = 'https://city.test/assets/start-spb.vws';
const CONST = { origin: CITY.origin, curbHeight: CITY.curbHeight, waterLevel: CITY.waterLevel };

let file, table;
beforeAll(async () => {
  const made = await bakeStart('spb', CONST);
  file = gzipSync(encodeStart(made));
  table = withGrids(await openStart(file));
}, 120000);

/** First difference of two values (typed arrays by their bytes), or null. */
function differ(a, b, at = '') {
  if (ArrayBuffer.isView(a)) {
    if (!ArrayBuffer.isView(b) || a.constructor !== b.constructor || a.length !== b.length) return `${at}: length or type`;
    return Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) ? `${at}: numbers` : null;
  }
  if (!a || typeof a !== 'object') return a === b || (!a && !b) ? null : `${at}: ${a} / ${b}`;
  if (!b || typeof b !== 'object') return `${at}: ${a} / ${b}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = differ(a[k], b[k], `${at}.${k}`);
    if (d) return d;
  }
  return null;
}

function makeCtx(day) {
  const query = new QueryStore(CITY.tileSize);
  const env = new Env();
  env.dayOfYear = day;
  const camera = new PerspectiveCamera(60, 16 / 9, 0.2, 25000);
  camera.position.set(0, 1.7, 9000);
  camera.updateMatrixWorld(true);
  const tokens = new Set();
  const busy = { begin: (l) => { const t = { l }; tokens.add(t); return t; }, end: (t) => tokens.delete(t), track: (p) => { const t = busy.begin(); return p.finally(() => busy.end(t)); }, get count() { return tokens.size; } };
  return { city: CITY, settings: new Settings({ persist: false, preset: 'high' }), env, scene: new Scene(), camera, workers: new WorkerPool({ inline: true }), world: { tiles: { query } }, engine: { busy, systems: { isReady: () => false } }, params: { raw: {} } };
}

/** What other systems and the screen get from the landmarks after the start. */
function face(ctx) {
  const api = ctx.world.landmarks;
  const far = {};
  for (const o of api.root.children) {
    const mesh = o.children.find((c) => c.name.endsWith(':far'));
    far[o.name] = { at: o.matrixWorld.elements.slice(), pos: mesh.geometry.attributes.position.array.slice(), col: mesh.geometry.attributes.aCol.array.slice(), index: mesh.geometry.index.array.slice() };
  }
  return { ids: api.ids, replaced: [...api.replaced].sort(), zones: api.zones, anchors: api.anchors(), far, walls: api.ids.map((id) => api.get(id).collision), radii: api.ids.map((id) => [api.get(id).radius, api.get(id).height]) };
}

describe('landmark start table', () => {
  it('unpacks what was packed, and says so when the file is no table', async () => {
    const t = { a: [1, { position: new Float32Array([1.5, -2, 3e9, 0, 1e-9, 7]) }], index: new Uint16Array([0, 65535, 7]), n: null, normal: new Int8Array([-127, 0, 127]), none: new Uint8Array(0) };
    const back = await openStart(gzipSync(encodeStart(t)));
    expect(differ(t, back)).toBe(null);
    // a host that stores it as text (scripts/host-build.mjs)
    const text = new TextEncoder().encode(JSON.stringify(gzipSync(encodeStart(t)).toString('base64')));
    expect(differ(t, await openStart(text))).toBe(null);
    await expect(openStart(new TextEncoder().encode('<!doctype html><title>x'))).rejects.toThrow(/not a start table/);
    await expect(openStart(encodeStart(t).slice(0, -3))).rejects.toThrow(/cut short/);
  });

  it('holds every model as the model itself has it, in every season', async () => {
    const ids = listIds('spb');
    expect(table.models.map((m) => m.id)).toEqual(ids);
    const wrong = [];
    for (const m of table.models) {
      const mod = await loadModule('spb', m.id);
      if (differ(mod.meta, m.meta)) wrong.push(`${m.id}: meta${differ(mod.meta, m.meta)}`);
      if (m.sculpts !== (typeof mod.sculpts === 'function')) wrong.push(`${m.id}: sculpts`);
      const days = (mod.meta.seasons || []).slice().sort((a, b) => a - b);
      expect(m.far.length, m.id).toBe(Math.max(1, days.length));
      // the middle of winter, of spring, of summer and the end of the year; a model that differs between them without
      // naming the days in `meta.seasons` would keep the look of the day the game was started on
      for (const day of [20, 125, 200, 355]) {
        const live = await buildLandmark({ city: 'spb', id: m.id, lod: 'far', quality: day === 20 ? 0.5 : 1, constants: CONST, collision: true, dayOfYear: day });
        let far = m.far[days.length ? days.filter((d) => day >= d).length % days.length : 0];
        if (typeof far === 'number') far = m.far[far];
        for (const k of ['main', 'text', 'items', 'bounds', 'tris', 'collision']) {
          const d = differ(live[k], far[k], k);
          if (d) wrong.push(`${m.id} on day ${day}: ${d}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  }, 120000);

  describe('the system started from it', () => {
    let fromModels, ctx;
    beforeAll(async () => {
      const a = makeCtx(172);
      await system.init(a);
      fromModels = face(a);
      system.dispose();
      hoisted.files.spb = TABLE_URL;
      vi.stubGlobal('fetch', async (url) => (String(url) === TABLE_URL ? new Response(file) : new Response('', { status: 404 })));
      hoisted.loaded.length = 0;
      ctx = makeCtx(172);
      await system.init(ctx);
    }, 120000);
    afterAll(() => {
      system.dispose();
      delete hoisted.files.spb;
      vi.unstubAllGlobals();
    });

    it('is the same city: ids, replaced houses, zones, walls and silhouettes', () => {
      const got = face(ctx);
      for (const k of Object.keys(fromModels)) expect(differ(fromModels[k], got[k], k), k).toBe(null);
      expect(ctx.world.landmarks.stats().far).toBe(listIds('spb').length);
      expect(hoisted.loaded).toEqual([]);
    });

    it('loads the code of a model when it is wanted closer, and changes the season from the table', async () => {
      const settle = async () => {
        for (let i = 0, quiet = 0; i < 2000 && quiet < 5; i++) {
          system.update(0.1, ctx);
          await new Promise((r) => setTimeout(r, 0));
          quiet = ctx.workers.pending === 0 && ctx.engine.busy.count === 0 ? quiet + 1 : 0;
        }
      };
      // a statue of the Summer Garden without its files: winter puts it into its case, the silhouette comes from the table
      const id = 'summer-garden-statues-a';
      const mesh = () => ctx.world.landmarks.root.children.find((o) => o.name === `landmark:${id}`).children.find((c) => c.name === `${id}:far`);
      const summer = mesh().geometry.attributes.position.array.slice();
      ctx.env.dayOfYear = 355;
      await settle();
      expect(differ(summer, mesh().geometry.attributes.position.array)).not.toBe(null);
      ctx.env.dayOfYear = 172;
      await settle();
      expect(differ(summer, mesh().geometry.attributes.position.array)).toBe(null);
      expect(hoisted.loaded).toEqual([]);
      const m = ctx.world.landmarks.get('anichkov-bridge');
      ctx.settings.set('landmarks.mid', 500);
      ctx.settings.set('landmarks.detail', 150);
      ctx.camera.position.set(m.x + 40, 1.7, m.z + 40);
      ctx.camera.lookAt(m.x, 2, m.z);
      ctx.camera.updateMatrixWorld(true);
      await settle();
      expect(ctx.world.landmarks.get('anichkov-bridge').shown).toBe('near');
      expect(new Set(hoisted.loaded).has('anichkov-bridge')).toBe(true);
      expect(new Set(hoisted.loaded).size).toBeLessThan(40);
    }, 60000);

    it('falls back to the models when the table cannot be had', async () => {
      system.dispose();
      hoisted.files.spb = 'https://city.test/assets/gone.vws';
      hoisted.loaded.length = 0;
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const c = makeCtx(172);
      await system.init(c);
      expect(hoisted.loaded[0]).toBe('ALL');
      expect(warn.mock.calls.some((x) => /start table/.test(String(x[0])))).toBe(true);
      warn.mockRestore();
      expect(differ(fromModels.ids, c.world.landmarks.ids)).toBe(null);
    }, 120000);

    it('builds what is biggest on the screen first, on one scale with the tiles', async () => {
      system.dispose();
      hoisted.files.spb = TABLE_URL;
      const c = makeCtx(172);
      await system.init(c);
      // Nevsky before Gostiny Dvor (59.93495, 30.33015), looking along its front
      c.camera.position.set(801, 1.7, 454);
      c.camera.lookAt(851, 8, 541);
      c.camera.updateMatrixWorld(true);
      const asked = [];
      const call = c.workers.call;
      c.workers.call = (name, args, o) => {
        if (name === 'landmark.build') asked.push({ id: args.id, lod: args.lod, p: o.priority() });
        return new Promise(() => {});
      };
      system.update(0.1, c);
      c.workers.call = call;
      asked.sort((a, b) => b.p - a.p);
      const tile = (metres) => asked.filter((x) => x.p > -metres).map((x) => `${x.id} ${x.lod}`);
      expect(asked[0]).toMatchObject({ id: 'gostiny-dvor', lod: 'mid' });
      expect(asked[0].p).toBeGreaterThan(2); // even before the tile the walker stands on (its layers: 0 to 2)
      // its near level next, before that tile too; everything else after it
      expect(asked[1]).toMatchObject({ id: 'gostiny-dvor', lod: 'near' });
      expect(asked[1].p).toBeGreaterThan(2);
      expect(asked[2].p).toBeLessThan(2);
      expect(tile(50).length).toBeLessThan(10); // the houses around do not wait for the skyline
    });
  });
});
