// The landmark system on node: real settings, env, inline worker pool, collision store; a stub engine.
// Checks the start-up contract (replaced ids and the far level of every model ready after init, collision
// registered), the LOD choice by distance with cross-fades, and that repeated trips free what they built.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Scene, PerspectiveCamera } from 'three';
import { Settings } from '../src/core/settings.js';
import { Env } from '../src/core/env.js';
import { WorkerPool } from '../src/core/workers.js';
import { QueryStore } from '../src/world/query.js';
import { Collision } from '../src/world/collision.js';
import { isReplaced } from '../src/world/landmark/replace.js';
import system from '../src/world/landmarks.js';

const CITY = { id: 'spb', origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6, tileSize: 250 };

function makeCtx() {
  const tokens = new Set();
  let next = 1;
  const busy = {
    begin(label) {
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
  return {
    city: CITY,
    settings: new Settings({ persist: false, preset: 'high' }),
    env: new Env(),
    scene: new Scene(),
    camera,
    workers: new WorkerPool({ inline: true }),
    world: { tiles: { query }, collision: new Collision(query) },
    engine: { busy, systems: { isReady: () => false } },
    params: { raw: {} },
  };
}

/** Run frames until the worker pool is empty and no fade runs (or the limit). */
async function settle(ctx, frames = 400) {
  for (let i = 0; i < frames; i++) {
    system.update(0.1, ctx);
    await new Promise((r) => setTimeout(r, 0));
    if (ctx.workers.pending === 0 && ctx.engine.busy.count === 0 && i > 3) {
      system.update(0.1, ctx);
      if (ctx.workers.pending === 0 && ctx.engine.busy.count === 0) return i;
    }
  }
  return -1;
}

function moveCamera(ctx, x, y, z) {
  ctx.camera.position.set(x, y, z);
  ctx.camera.updateMatrixWorld(true);
}

describe('landmarks system', () => {
  let ctx;
  beforeAll(async () => {
    ctx = makeCtx();
    moveCamera(ctx, 0, 1.7, 5000); // far away: only the skyline level
    await system.init(ctx);
  }, 60000);
  afterAll(() => {
    system.dispose();
  });

  it('publishes the API synchronously after init, with the replaced ids', () => {
    const api = ctx.world.landmarks;
    expect(api).toBeTruthy();
    expect(api.ids).toContain('alexander-column');
    expect(api.isReplaced(-2000648)).toBe(true);
    expect(api.replaced.size).toBeGreaterThan(30); // the relation and its parts
    expect(isReplaced(-2000648)).toBe(true); // the worker side was told (inline pool: same module)
    const col = api.get('alexander-column');
    expect(col.collision && col.collision.segs).toBeGreaterThan(10);
  });

  it('has the far level of every model ready after init and registers collision', async () => {
    const st = ctx.world.landmarks.stats();
    expect(st.far).toBe(st.models);
    await settle(ctx);
    const col = ctx.world.landmarks.get('alexander-column');
    expect(col.shown).toBe('far');
    // a walker pushing north at the column from the south is stopped by the fence (8.25 m + rail, a square
    // turned by 323.5°: between 8.4 and 12 m from the centre) and slides along it, never getting inside
    const p = { x: col.x, y: 0.15, z: col.z + 30 };
    const to = { x: 0, y: 0.15, z: 0 };
    let closest = Infinity;
    for (let i = 0; i < 150; i++) {
      to.x = p.x;
      to.z = p.z - 0.2;
      ctx.world.collision.resolve(p, to, 0.3, 1.8, p);
      closest = Math.min(closest, Math.hypot(p.x - col.x, p.z - col.z));
    }
    const d = Math.hypot(p.x - col.x, p.z - col.z);
    expect(closest).toBeGreaterThan(8.3);
    expect(d).toBeLessThan(12.5); // 30 m of pushing, yet it is held at the fence
    expect(ctx.world.collision.blocked(col.x + 40, col.z + 40, 0.3, 0.15, 1.8)).toBe(false);
  });

  it('switches levels by distance, cross-fading, and frees them when the camera goes away', async () => {
    const api = ctx.world.landmarks;
    const col = api.get('alexander-column');
    // street level, 60 m away: near
    moveCamera(ctx, col.x, 1.7, col.z + 60);
    expect(await settle(ctx)).toBeGreaterThanOrEqual(0);
    expect(api.get('alexander-column').shown).toBe('near');
    let st = api.stats();
    expect(st.near).toBeGreaterThanOrEqual(1);
    // the whole Palace Square ensemble is near here (the README budgets ~900k triangles for it)
    expect(st.shownTriangles).toBeLessThan(1200000);
    // the near mesh does not cast; the mid level does it on the shadow layer (one proxy per near model)
    expect(st.shadowProxies).toBe(st.near);
    const casters = [];
    api.root.traverse((o) => {
      if (o.isMesh && o.visible && o.castShadow) casters.push(o.name);
    });
    expect(casters).toContain('alexander-column:shadow');
    expect(casters.filter((n) => n.includes(':near'))).toEqual([]);
    // other views (the water reflection) get the mid level: the near meshes skip them, the stand-in skips the
    // player's camera; a draw range of -1 makes three skip the draw, and it is put back after
    expect(st.standIns).toBe(st.near);
    const near = [], alt = [];
    api.root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      if (o.name === 'alexander-column:other-views') alt.push(o);
      else if (o.name.startsWith('alexander-column:near')) near.push(o);
    });
    expect(alt.length).toBe(1);
    expect(near.length).toBeGreaterThanOrEqual(1);
    const mirror = new PerspectiveCamera();
    const drawn = (o, cam) => {
      const before = o.geometry.drawRange.count;
      o.onBeforeRender(null, ctx.scene, cam, o.geometry, o.material, null);
      const count = o.geometry.drawRange.count;
      o.onAfterRender(null, ctx.scene, cam, o.geometry, o.material, null);
      expect(o.geometry.drawRange.count).toBe(before);
      return count !== -1;
    };
    for (const o of near) {
      expect(drawn(o, ctx.camera)).toBe(true);
      expect(drawn(o, mirror)).toBe(false);
    }
    expect(drawn(alt[0], ctx.camera)).toBe(false);
    expect(drawn(alt[0], mirror)).toBe(true);
    expect(alt[0].castShadow).toBe(false);
    // 1200 m: mid; the near level is freed
    moveCamera(ctx, col.x, 1.7, col.z + 1200);
    await settle(ctx);
    expect(api.get('alexander-column').shown).toBe('mid');
    let colNear = 0;
    api.root.traverse((o) => {
      if (o.isMesh && o.name.startsWith('alexander-column:near')) colNear++;
    });
    expect(colNear).toBe(0); // other models may still hold theirs (General Staff by hysteresis, Nicholas I)
    // 5 km: far, mid freed
    moveCamera(ctx, col.x, 1.7, col.z + 5000);
    await settle(ctx);
    expect(api.get('alexander-column').shown).toBe('far');
    expect(api.stats().mid).toBe(0);
  }, 120000);

  it('does not leak over repeated trips (levels, materials, collision)', async () => {
    const api = ctx.world.landmarks;
    const col = api.get('alexander-column');
    // the baseline at the same spot as the end of each trip (5 km south, where the last test left the camera,
    // has the south-west landmarks at mid, so the counts differ there without any leak)
    moveCamera(ctx, col.x, 1.7, col.z + 6000);
    await settle(ctx);
    const before = api.stats();
    for (let i = 0; i < 6; i++) {
      moveCamera(ctx, col.x + (i % 2) * 20, 1.7, col.z + 50);
      await settle(ctx);
      expect(api.get('alexander-column').shown).toBe('near');
      moveCamera(ctx, col.x, 1.7, col.z + 6000);
      await settle(ctx);
    }
    const after = api.stats();
    expect(after.near).toBe(0);
    expect(after.mid).toBe(0);
    expect(after.shadowProxies).toBe(0);
    expect(after.standIns).toBe(0);
    expect(after.far).toBe(before.far);
    expect(after.materials).toBe(before.materials);
    expect(after.bytes).toBe(before.bytes);
    expect(after.builds).toBeGreaterThan(before.builds);
    // the scene holds only the far meshes again
    let meshes = 0;
    api.root.traverse((o) => {
      if (o.isMesh) meshes++;
    });
    expect(meshes).toBe(after.far + countFarText(api));
  }, 240000);

  it('rebuilds near and mid when the quality changes, keeping the far level', async () => {
    const api = ctx.world.landmarks;
    const col = api.get('alexander-column');
    moveCamera(ctx, col.x, 1.7, col.z + 60);
    await settle(ctx);
    const t0 = api.stats().shownTriangles;
    ctx.settings.set('landmarks.quality', 'low');
    expect(api.get('alexander-column').shown).toBe('far');
    await settle(ctx);
    expect(api.get('alexander-column').shown).toBe('near');
    const t1 = api.stats().shownTriangles;
    expect(t1).toBeLessThan(t0);
    ctx.settings.set('landmarks.quality', 'high');
    await settle(ctx);
  }, 120000);
});

function countFarText(api) {
  let n = 0;
  api.root.traverse((o) => {
    if (o.isMesh && /:far:text$/.test(o.name)) n++;
  });
  return n;
}

describe('landmarks system: a model that fails to build', () => {
  it('is dropped and replaces nothing, so the generic building stays', async () => {
    const ctx = makeCtx();
    const pool = ctx.workers;
    ctx.workers = {
      call: (name, args, opts) => (name === 'landmark.build' ? Promise.reject(new Error('broken model')) : pool.call(name, args, opts)),
      broadcast: (name, args) => pool.broadcast(name, args),
      get pending() {
        return pool.pending;
      },
    };
    moveCamera(ctx, 0, 1.7, 5000);
    await system.init(ctx);
    const api = ctx.world.landmarks;
    expect(api.ids).not.toContain('alexander-column');
    expect(api.isReplaced(-2000648)).toBe(false);
    expect(isReplaced(-2000648)).toBe(false);
    system.update(0.1, ctx);
    system.dispose();
  });
});
