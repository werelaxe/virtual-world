import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { City, loadCity, loadCityList } from '../src/core/city.js';

const manifest = JSON.parse(readFileSync(new URL('../public/data/_test/manifest.json', import.meta.url), 'utf8'));
const BASE = 'https://host.example/sub/path/data/';
const city = () => new City(structuredClone(manifest), { baseUrl: BASE, id: '_test' });

describe('City: coordinates', () => {
  it('world = (e, up, -n): north is -Z, east is +X', () => {
    const c = city();
    const o = c.toWorld(c.origin.lat, c.origin.lon, 5);
    expect(o).toEqual({ x: 0, y: 5, z: 0 });
    const north = c.toWorld(c.origin.lat + 0.001, c.origin.lon);
    expect(north.z).toBeCloseTo(-111.319, 2);
    expect(north.x).toBeCloseTo(0);
    const east = c.toWorld(c.origin.lat, c.origin.lon + 0.001);
    expect(east.x).toBeGreaterThan(55);
    expect(east.z).toBeCloseTo(0);
    const back = c.fromWorld(east.x, north.z);
    expect(back.lat).toBeCloseTo(c.origin.lat + 0.001, 10);
    expect(back.lon).toBeCloseTo(c.origin.lon + 0.001, 10);
    const p = c.project(c.origin.lat + 0.001, c.origin.lon + 0.001);
    expect(p.e).toBeCloseTo(east.x, 9);
    expect(p.n).toBeCloseTo(-north.z, 9);
    expect(c.unproject(p.e, p.n).lat).toBeCloseTo(c.origin.lat + 0.001, 10);
  });

  it('writes into a provided vector-like object', () => {
    const c = city();
    const v = { x: 9, y: 9, z: 9, isVector3: true };
    expect(c.toWorld(c.origin.lat, c.origin.lon, 1, v)).toBe(v);
    expect(v).toMatchObject({ x: 0, y: 1, z: 0 });
  });

  it('bounds', () => {
    const c = city();
    expect(c.inBounds(0, 0)).toBe(true);
    expect(c.inBounds(1999, -1999)).toBe(true);
    expect(c.inBounds(2001, 0)).toBe(false);
    expect(c.inBounds(2001, 0, 10)).toBe(true);
  });
});

describe('City: tiles and chunks (docs/data-format.md)', () => {
  const c = city();

  it('tile (i, j) covers e in [iT, (i+1)T), n in [jT, (j+1)T); n = -z', () => {
    expect(c.tileSize).toBe(250);
    expect(c.tileAt(10, -10)).toEqual({ i: 0, j: 0 }); // 10 m east, 10 m north
    expect(c.tileAt(10, 10)).toEqual({ i: 0, j: -1 }); // 10 m south
    expect(c.tileAt(-10, -260)).toEqual({ i: -1, j: 1 });
    expect(c.tileKeyAt(-10, 10)).toBe('-1_-1');
    expect(c.tileKeyAt(749, -501)).toBe('2_2');
    expect(c.tileKey(3, -2)).toBe('3_-2');
    expect(c.parseKey('3_-2')).toEqual({ i: 3, j: -2 });
  });

  it('tile origin is the south-west corner; local centimetres map to world', () => {
    expect(c.tileOrigin(3, -2)).toEqual({ x: 750, z: 500 });
    // tile-local (qx, qy) = (12345, 2500) cm in tile (3, -2): e = 750 + 123.45, n = -500 + 25
    const o = c.tileOrigin(3, -2);
    const x = o.x + 12345 / 100;
    const z = o.z - 2500 / 100;
    expect(x).toBeCloseTo(873.45);
    expect(z).toBeCloseTo(475);
    expect(c.tileAt(x, z)).toEqual({ i: 3, j: -2 });
    expect(c.tileBounds(3, -2)).toEqual({ minX: 750, maxX: 1000, minZ: 250, maxZ: 500 });
    expect(c.tileBounds(0, 0)).toEqual({ minX: 0, maxX: 250, minZ: -250, maxZ: 0 });
    expect(c.tileAt(0, 0)).toEqual({ i: 0, j: 0 }); // no negative zero
  });

  it('chunk = floor(i / C), floor(j / C), also for negative tiles', () => {
    expect(c.chunkTiles).toBe(4);
    expect(c.chunkOf(0, 0)).toEqual({ ci: 0, cj: 0 });
    expect(c.chunkOf(3, 3)).toEqual({ ci: 0, cj: 0 });
    expect(c.chunkOf(4, -1)).toEqual({ ci: 1, cj: -1 });
    expect(c.chunkOf(-4, -5)).toEqual({ ci: -1, cj: -2 });
    expect(c.chunkKeyOf(-1, 7)).toBe('-1_1');
  });

  it('knows which chunks and tiles exist', () => {
    const m = structuredClone(manifest);
    m.chunks = ['0_0', '-1_0'];
    m.tileRange = { iMin: -4, iMax: 3, jMin: 0, jMax: 3 };
    const d = new City(m, { baseUrl: BASE, id: 'x' });
    expect(d.hasChunk('0_0')).toBe(true);
    expect(d.hasChunk('1_0')).toBe(false);
    expect(d.hasTile(2, 1)).toBe(true);
    expect(d.hasTile(-3, 2)).toBe(true);
    expect(d.hasTile(4, 1)).toBe(false); // outside the tile range
    expect(d.hasTile(-1, -1)).toBe(false);
  });
});

describe('City: data URLs', () => {
  it('are absolute and relative to the data directory of the page', () => {
    const c = city();
    expect(c.dataUrl('far.vwz')).toBe('https://host.example/sub/path/data/_test/far.vwz');
    expect(c.chunkUrl('-1_0')).toBe('https://host.example/sub/path/data/_test/chunks/-1_0.vwz');
  });

  it('uses the directory id, not the id inside the manifest, for URLs', () => {
    const m = structuredClone(manifest);
    m.id = 'something-else';
    expect(new City(m, { baseUrl: BASE, id: '_test' }).dataUrl('nav.vwz')).toContain('/data/_test/nav.vwz');
  });
});

describe('City: landmarks and poses', () => {
  const c = city();

  it('adds planar and world coordinates to landmarks', () => {
    const l = c.landmark('column');
    expect(l.name).toBe('Колонна на площади');
    expect(l.x).toBeCloseTo(40, 0);
    expect(l.z).toBeCloseTo(0, 1);
    expect(l.e).toBe(l.x);
    expect(l.n).toBeCloseTo(-l.z);
    expect(c.landmark('COLUMN')).toBe(l);
    expect(c.landmark('nope')).toBeUndefined();
  });

  it('prefers e/n baked by the pipeline over its own projection', () => {
    const m = structuredClone(manifest);
    m.landmarks = [{ id: 'baked', name: 'x', lat: 0, lon: 0, e: 12, n: 34 }];
    const l = new City(m, { baseUrl: BASE }).landmark('baked');
    expect(l.x).toBe(12);
    expect(l.z).toBe(-34);
  });

  it('default landmark pose: in the air, outside, looking at the landmark', () => {
    const l = c.landmark('column');
    const p = c.landmarkPose('column');
    expect(p.alt).toBeGreaterThan(3); // flying
    const dx = l.x - p.x;
    const dz = l.z - p.z;
    expect(Math.hypot(dx, dz)).toBeGreaterThan(100);
    const yaw = (p.yaw * Math.PI) / 180;
    // the heading (sin yaw, -cos yaw) points from the pose to the landmark
    expect(Math.sin(yaw)).toBeCloseTo(dx / Math.hypot(dx, dz), 6);
    expect(-Math.cos(yaw)).toBeCloseTo(dz / Math.hypot(dx, dz), 6);
    expect(p.pitch).toBeLessThan(0);
    expect(c.landmarkPose('nope')).toBeNull();
  });

  it('uses a curated view when the city config has one', () => {
    const p = c.landmarkPose('street');
    expect(p.alt).toBeUndefined(); // standing on the ground
    expect(p.yaw).toBe(0);
    expect(p.pitch).toBe(2);
    expect(p.x).toBeCloseTo(0, 1);
    expect(p.z).toBeCloseTo(90, 0);
  });

  it('spawn pose comes from the manifest', () => {
    const p = c.spawnPose();
    expect(p.x).toBeCloseTo(0, 1);
    expect(p.z).toBeCloseTo(60, 0);
    expect(p.yaw).toBe(0);
    expect(p.alt).toBeUndefined();
  });
});

describe('loadCity', () => {
  afterEach(() => vi.unstubAllGlobals());

  const respond = (routes) =>
    vi.fn(async (url) => {
      const body = routes[url];
      if (body === undefined) return { ok: false, status: 404, text: async () => 'not found' };
      return { ok: true, status: 200, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) };
    });

  it('loads the named city without asking for cities.json', async () => {
    const fetch = respond({ [BASE + '_test/manifest.json']: manifest });
    vi.stubGlobal('fetch', fetch);
    const c = await loadCity({ baseUrl: BASE, id: '_test' });
    expect(c.error).toBeNull();
    expect(c.id).toBe('_test');
    expect(c.name.ru).toBe('Тестовый город');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('takes the first city of cities.json when none is named, else "spb"', async () => {
    vi.stubGlobal('fetch', respond({ [BASE + 'cities.json']: [{ id: 'msk', name: { ru: 'Москва', en: 'Moscow' } }], [BASE + 'msk/manifest.json']: { ...manifest, id: 'msk' } }));
    const c = await loadCity({ baseUrl: BASE });
    expect(c.id).toBe('msk');
    expect(c.list).toHaveLength(1);
    vi.stubGlobal('fetch', respond({ [BASE + 'spb/manifest.json']: { ...manifest, id: 'spb' } }));
    expect((await loadCity({ baseUrl: BASE })).id).toBe('spb');
    expect(await loadCityList(BASE)).toEqual([]);
  });

  it('returns an empty stand-in with an error when the manifest is missing or is not JSON', async () => {
    vi.stubGlobal('fetch', respond({}));
    const missing = await loadCity({ baseUrl: BASE, id: 'nowhere' });
    expect(missing.error.message).toMatch(/HTTP 404/);
    expect(missing.id).toBe('nowhere');
    expect(missing.chunks.size).toBe(0);
    expect(missing.spawnPose()).toMatchObject({ x: 0, z: 0 });
    // a dev server answers unknown paths with index.html
    vi.stubGlobal('fetch', respond({ [BASE + 'spa/manifest.json']: '<!doctype html><html></html>' }));
    expect((await loadCity({ baseUrl: BASE, id: 'spa' })).error.message).toMatch(/not JSON/);
    expect((await loadCity({ baseUrl: BASE, id: '../etc' })).error.message).toMatch(/invalid city id/);
  });
});
