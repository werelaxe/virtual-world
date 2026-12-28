// Photo surfaces in the landmark system (src/world/landmarks.js `updatePhotos`, landmark/photos.js): nothing of them is
// asked for at the start of the city, the atlas of a landmark comes only when the player is near and the setting is
// on, goes when he leaves, and a file that cannot be had leaves the coarse colours without an error.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Scene, PerspectiveCamera } from 'three';
import { Settings } from '../src/core/settings.js';
import { Env } from '../src/core/env.js';
import { WorkerPool } from '../src/core/workers.js';
import { QueryStore } from '../src/world/query.js';
import { Collision } from '../src/world/collision.js';
import { PATTERN } from '../src/world/landmark/mats.js';
import { START_HOLD_S, PHOTO_FADE_S, LINGER_S } from '../src/world/landmark/photos.js';
import system from '../src/world/landmarks.js';

const hoisted = vi.hoisted(() => ({ load: null }));
vi.mock('../src/world/landmark/photos.js', async (original) => ({ ...(await original()), loadPhotoAtlas: (...a) => hoisted.load(...a) }));

const CITY = { id: 'spb', origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6, tileSize: 250 };
const ID = 'savior-on-blood';

function makeCtx() {
  const tokens = new Set();
  let next = 1;
  const busy = {
    begin() {
      const t = next++;
      tokens.add(t);
      return t;
    },
    end(t) {
      tokens.delete(t);
    },
    track(p) {
      const t = busy.begin();
      return Promise.resolve(p).finally(() => busy.end(t));
    },
    get count() {
      return tokens.size;
    },
  };
  const camera = new PerspectiveCamera(60, 16 / 9, 0.2, 25000);
  const query = new QueryStore(CITY.tileSize);
  const workers = new WorkerPool({ inline: true });
  const fetchJson = vi.fn(async (path) => {
    if (path !== 'photos/index.json') throw new Error(`no ${path}`);
    return JSON.parse(readFileSync('public/data/spb/photos/index.json', 'utf8'));
  });
  return {
    city: { ...CITY, fetchJson, dataUrl: (p) => `https://city.test/data/spb/${p}` },
    settings: new Settings({ persist: false, preset: 'high' }),
    env: new Env(),
    scene: new Scene(),
    camera,
    workers,
    world: { tiles: { query }, collision: new Collision(query) },
    engine: {
      busy,
      systems: { isReady: () => false },
      get idle() {
        return busy.count === 0 && workers.pending === 0;
      },
    },
    params: { raw: {} },
  };
}

async function frames(ctx, n, dt = 0.1) {
  for (let i = 0; i < n; i++) {
    system.update(dt, ctx);
    await new Promise((r) => setTimeout(r, 0));
  }
}

function moveCamera(ctx, x, y, z) {
  ctx.camera.position.set(x, y, z);
  ctx.camera.lookAt(ctx.target.x, 12, ctx.target.z);
  ctx.camera.updateMatrixWorld(true);
}

/** How many vertices of a level are photo panels, and what its material samples. */
function look(api, lod) {
  const mesh = api.root.getObjectByName(`${ID}:${lod}`);
  if (!mesh) return null;
  const a = mesh.geometry.getAttribute('aMat');
  let n = 0;
  for (let i = 0; i < a.count; i++) if (a.getY(i) === PATTERN.photo) n++;
  const u = mesh.material.lm;
  return { panels: n, map: u.uLmPhotoMap.value, mix: u.uLmPhotoMix.value };
}

describe('photo surfaces in the landmark system', () => {
  let ctx, api, m;
  const texture = { isFake: true };
  const release = vi.fn();
  beforeAll(async () => {
    hoisted.load = vi.fn(async () => ({ texture, bytes: 14e6, release }));
    ctx = makeCtx();
    ctx.target = { x: 0, z: 0 };
    ctx.camera.position.set(0, 1.7, 5000);
    ctx.camera.updateMatrixWorld(true);
    await system.init(ctx);
    api = ctx.world.landmarks;
    m = api.get(ID);
    ctx.target = { x: m.x, z: m.z };
  }, 120000);
  afterAll(() => system.dispose());

  it('at the start: no index, no atlas; the model stands with the figures drawn by code', async () => {
    // the player starts 60 m from the church, and everything in range is built
    moveCamera(ctx, m.x - 85, 1.7, m.z - 18);
    for (let i = 0; i < 300 && !(api.get(ID).shown === 'near' && ctx.workers.pending === 0); i++) await frames(ctx, 1, 0.016);
    expect(api.get(ID).shown).toBe('near');
    expect(ctx.city.fetchJson).not.toHaveBeenCalled();
    expect(hoisted.load).not.toHaveBeenCalled();
    expect(look(api, 'near')).toMatchObject({ panels: 0, map: null, mix: 0 });
    expect(api.stats().photos).toMatchObject({ atlases: 0, bytes: 0 });
  }, 120000);

  // (the counters of the mocks start anew with every test: `clearMocks`)
  it('once the start is over: the index, the panels in their coarse colours, then the photograph fading in', async () => {
    await frames(ctx, Math.ceil(START_HOLD_S / 0.1) + 5);
    for (let i = 0; i < 400 && !(look(api, 'near') && look(api, 'near').panels > 0 && look(api, 'near').mix >= 1); i++) await frames(ctx, 1, 0.05);
    expect(ctx.city.fetchJson).toHaveBeenCalledTimes(1);
    expect(ctx.city.fetchJson).toHaveBeenCalledWith('photos/index.json');
    expect(hoisted.load).toHaveBeenCalledTimes(1);
    expect(hoisted.load.mock.calls[0][0]).toBe('https://city.test/data/spb/photos/savior-on-blood.webp');
    const near = look(api, 'near');
    expect(near.panels).toBeGreaterThan(100);
    expect(near.map).toBe(texture);
    expect(near.mix).toBe(1);
    expect(api.stats().photos).toMatchObject({ atlases: 1, bytes: 14e6, loaded: 1, failed: 0 });
    // the far level has no panels and was not built again: it is what the start table holds
    expect(look(api, 'far').panels).toBe(0);
    expect(await api.photoCredits()).toEqual({ authors: ['Irenzya', 'Je-str', 'Shakko', 'Shesmax', 'Александр Байдуков'], licences: ['CC BY-SA 3.0', 'CC BY-SA 4.0'] });
    expect(ctx.city.fetchJson).toHaveBeenCalledTimes(1);
  }, 120000);

  it('the setting off: the model as code draws it, and the texture is given back; on again: the panels and the photograph', async () => {
    ctx.settings.set('landmarks.photos', false);
    await frames(ctx, 3, PHOTO_FADE_S / 2);
    expect(look(api, 'near').mix).toBe(0);
    expect(api.stats().photos).toMatchObject({ atlases: 1, freed: 0 }); // it lingers
    await frames(ctx, 4, LINGER_S / 2);
    expect(api.stats().photos).toMatchObject({ atlases: 0, freed: 1 });
    expect(api.stats().photos).toMatchObject({ atlases: 0, bytes: 0 });
    // the near and mid levels were built again without the panels: what "low" shows is the model's own drawing
    for (let i = 0; i < 400 && (look(api, 'near').panels > 0 || look(api, 'mid').panels > 0 || ctx.workers.pending > 0); i++) await frames(ctx, 1, 0.05);
    expect(look(api, 'near').panels).toBe(0);
    expect(look(api, 'mid').panels).toBe(0);
    expect(look(api, 'near').map).toBe(null);
    expect(api.get(ID).shown).toBe('near'); // and it never went away
    ctx.settings.set('landmarks.photos', true);
    for (let i = 0; i < 400 && !(look(api, 'near').panels > 0 && look(api, 'near').mix >= 1); i++) await frames(ctx, 1, 0.05);
    expect(look(api, 'near').panels).toBeGreaterThan(100);
    expect(api.stats().photos).toMatchObject({ atlases: 1, loaded: 2, freed: 1 }); // asked for again
    expect(look(api, 'near').mix).toBe(1);
    expect(ctx.city.fetchJson).toHaveBeenCalledTimes(0); // the index is not fetched twice (the counter is of this test)
  }, 120000);

  it('beyond the distance of the setting: not asked for; kept a little further than it was asked for', async () => {
    const reach = ctx.settings.get('landmarks.photoDistance');
    expect(reach).toBe(250);
    const loaded = api.stats().photos.loaded;
    /** Stand where the system measures `d` metres to the model (it measures to its body, not to its middle). */
    const standAt = async (d) => {
      moveCamera(ctx, m.x - (d + 40), 1.7, m.z);
      await frames(ctx, 2, 0.1);
      moveCamera(ctx, m.x - (d + 40) - (d - api.get(ID).distance), 1.7, m.z);
      await frames(ctx, 10, 0.1);
      expect(Math.abs(api.get(ID).distance - d)).toBeLessThan(3);
    };
    // kept while the player backs off a little past the distance (no flicker at the line)
    await standAt(reach + 25);
    expect(look(api, api.get(ID).shown).mix).toBe(1);
    await standAt(reach * 1.2 + 30);
    await frames(ctx, 4, LINGER_S / 2);
    expect(api.stats().photos).toMatchObject({ atlases: 0, bytes: 0 });
    // and coming back to just outside the distance does not bring it
    await standAt(reach + 25);
    expect(api.stats().photos).toMatchObject({ atlases: 0, loaded });
    for (const l of ['near', 'mid']) if (look(api, l)) expect(look(api, l)).toMatchObject({ map: null, mix: 0 });
  }, 60000);

  it('a file that cannot be had: the coarse colours stay, nothing is thrown, nothing is asked again at once', async () => {
    hoisted.load = vi.fn(async () => {
      throw new Error('HTTP 404');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    moveCamera(ctx, m.x - 85, 1.7, m.z - 18);
    await frames(ctx, 60, 0.1);
    expect(hoisted.load).toHaveBeenCalledTimes(1);
    for (const l of ['near', 'mid']) if (look(api, l)) expect(look(api, l)).toMatchObject({ map: null, mix: 0 });
    expect(api.stats().photos).toMatchObject({ atlases: 0, failed: 1 });
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(ctx.engine.busy.count).toBe(0);
    warn.mockRestore();
    error.mockRestore();
  }, 60000);
});
