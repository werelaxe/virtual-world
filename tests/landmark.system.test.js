// The landmark system on node: real settings, env, inline worker pool, collision store; a stub engine.
// Checks the start-up contract (replaced ids and the far level of every model ready after init, collision
// registered), the LOD choice by distance with cross-fades, the near choice by size on screen and the triangle
// budget, and that repeated trips free what they built.
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { Scene, PerspectiveCamera } from 'three';
import { Settings } from '../src/core/settings.js';
import { Env } from '../src/core/env.js';
import { WorkerPool } from '../src/core/workers.js';
import { QueryStore } from '../src/world/query.js';
import { Collision } from '../src/world/collision.js';
import { isReplaced } from '../src/world/landmark/replace.js';
import system, { seasonKey } from '../src/world/landmarks.js';
import { GROUPS } from '../src/cities/spb/landmarks/summer-garden/statuary.js';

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

/** Put the camera at (x, y, z) looking along a compass bearing (0 = north, the default -z), level. */
function moveCamera(ctx, x, y, z, yawDeg = 0) {
  ctx.camera.position.set(x, y, z);
  ctx.camera.rotation.set(0, (-yawDeg * Math.PI) / 180, 0, 'YXZ');
  ctx.camera.updateMatrixWorld(true);
}

/** Names of the models shown at the near level and in the camera's view. */
function nearInView(api) {
  return api.ids.filter((id) => {
    const m = api.get(id);
    return m.shown === 'near' && m.inView;
  });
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
  beforeEach(() => {
    // each test starts from the preset values, whatever the one before it changed or where it stopped
    for (const k of ['landmarks.budget', 'landmarks.minSize', 'landmarks.detail', 'landmarks.quality']) ctx.settings.reset(k);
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
    // looking north from the column: the Palace Square ensemble in view is near (the README budgets ~900k
    // triangles for it). What the camera draws is what is in its view (three culls the rest by bounding sphere),
    // so the cap is on that; the near levels in view stay inside the budget of the preset (high: 850k).
    expect(nearInView(api)).toEqual(expect.arrayContaining(['winter-palace', 'alexander-column']));
    expect(st.viewTriangles).toBeLessThan(1200000);
    expect(st.nearViewTriangles).toBeLessThanOrEqual(st.budget);
    // everything shown, in view or not (the rest is the mid level of every model within 2 km: shadow casters).
    // The railing of the Mikhailovsky Garden is a landmark of its own since 28 Dec 2026 (it names `midTo` and `farTo`:
    // nothing of it is shown from here), so the line is 1.2M again. Measured that day: 1 199 449 with the other models
    // as committed; a mid level that grows (the Singer House of the same day: 9 954 triangles against 6 048) breaks it.
    expect(st.shownTriangles).toBeLessThan(1200000);
    // models out of view are not made near: the Admiralty (west, behind the left edge) and the Kazan colonnade
    // (south, behind) stay at mid
    expect(api.get('admiralty').inView).toBe(false);
    expect(api.get('admiralty').shown).toBe('mid');
    expect(api.get('kazan-colonnade-west').shown).toBe('mid');
    // a low model a kilometre away is a silhouette, not thousands of triangles (50 of its heights: Model.midTo)
    const low = api.get('summer-garden-statues-h');
    expect(low.distance).toBeGreaterThan(low.midTo);
    expect(low.shown).toBe('far');
    expect(api.get('isaac').shown).toBe('mid');
    // the near mesh does not cast; the mid level does it on the shadow layer (one proxy per near model shown)
    expect(st.shadowProxies).toBe(st.shownNear);
    const casters = [];
    api.root.traverse((o) => {
      if (o.isMesh && o.visible && o.castShadow) casters.push(o.name);
    });
    expect(casters).toContain('alexander-column:shadow');
    expect(casters.filter((n) => n.includes(':near'))).toEqual([]);
    // other views (the water reflection) get the mid level: the near meshes skip them, the stand-in skips the
    // player's camera; a draw range of -1 makes three skip the draw, and it is put back after
    expect(st.standIns).toBe(st.shownNear);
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

  it('keeps the near levels in view inside the triangle budget, the biggest on screen first', async () => {
    const api = ctx.world.landmarks;
    const col = api.get('alexander-column');
    // the budget alone (the occlusion rule is the next test: from here it hides what stands behind the Winter Palace)
    ctx.settings.set('landmarks.occlusion', false);
    moveCamera(ctx, col.x, 1.7, col.z + 60);
    await settle(ctx);
    const full = nearInView(api);
    expect(full.length).toBeGreaterThanOrEqual(4);
    // a budget a little over the Winter Palace alone: it stays near (biggest on screen), and so do the models
    // that span half the screen height or more (the column, the General Staff seen from inside its arc), budget
    // or not; the smaller ones go mid
    const wp = api.get('winter-palace');
    expect(wp.nearTris).toBeGreaterThan(0);
    ctx.settings.set('landmarks.budget', Math.ceil(wp.nearTris / 1000 + 10));
    await settle(ctx);
    let st = api.stats();
    const tight = nearInView(api);
    expect(tight).toContain('winter-palace');
    expect(tight.length).toBeLessThan(full.length);
    expect(st.demoted).toBeGreaterThan(0);
    let must = 0;
    for (const id of tight) if (api.get(id).px >= st.mustPx || id === 'winter-palace') must += api.get(id).nearTris;
    expect(st.nearViewTriangles).toBeLessThanOrEqual(Math.max(st.budget, must));
    // what was demoted is smaller on screen than every model kept, and shows its mid level
    const smallestKept = Math.min(...tight.map((id) => api.get(id).px));
    for (const id of full) {
      if (tight.includes(id)) continue;
      const m = api.get(id);
      expect(m.demoted).toBe(true);
      expect(m.shown).toBe('mid');
      expect(m.px).toBeLessThan(smallestKept);
      expect(m.px).toBeLessThan(st.mustPx);
    }
    // the same frames again change nothing (no flicker at the edge of the budget)
    await settle(ctx);
    expect(nearInView(api)).toEqual(tight);
    // a size threshold of 200 px (the most the setting takes): what is smaller on screen goes mid, whatever the
    // budget (the smaller ones are mid already, so they are held to the full threshold)
    ctx.settings.set('landmarks.budget', 3000);
    ctx.settings.set('landmarks.minSize', 200);
    await settle(ctx);
    const big = nearInView(api);
    expect(big).toContain('winter-palace');
    expect(big.length).toBeLessThan(full.length);
    for (const id of full) {
      const m = api.get(id);
      if (m.meta.nearTo > 0) continue; // sculpture with a distance of its own: `nearTo` shrinks as the threshold grows
      expect(big.includes(id)).toBe(m.px >= 200);
    }
    // back to the preset: everything near again
    ctx.settings.reset('landmarks.minSize');
    ctx.settings.reset('landmarks.budget');
    await settle(ctx);
    expect(nearInView(api).sort()).toEqual([...full].sort());
    // turned round (south, towards the General Staff): the Winter Palace is behind the camera and is not counted
    moveCamera(ctx, col.x, 1.7, col.z + 60, 180);
    await settle(ctx);
    expect(api.get('winter-palace').inView).toBe(false);
    expect(nearInView(api)).toContain('general-staff');
    st = api.stats();
    expect(st.nearViewTriangles).toBeLessThanOrEqual(st.budget);
    ctx.settings.reset('landmarks.occlusion');
  }, 120000);

  it('shows the mid level of a model hidden behind another one, and the near level again once it is seen', async () => {
    // from the Alexander Column the Palace Bridge stands behind the Winter Palace (the lines of sight are tested
    // against the collision walls of the models: no houses in this test)
    const api = ctx.world.landmarks;
    const col = api.get('alexander-column');
    moveCamera(ctx, col.x, 1.7, col.z + 60);
    await settle(ctx);
    // one model is tested a frame and it takes two hidden answers in a row: `settle` alone may stop after five
    // frames, as soon as nothing is loading, which is too few when the walls in front came last
    for (let i = 0; i < 60; i++) system.update(0.1, ctx);
    await settle(ctx);
    const pb = api.get('palace-bridge');
    expect(pb.occluded).toBe(true);
    expect(pb.shown).not.toBe('near');
    expect(api.get('winter-palace').occluded).toBe(false);
    expect(api.get('winter-palace').shown).toBe('near');
    expect(api.stats().occluded).toBeGreaterThan(0);
    // the rule off: the bridge is near again
    ctx.settings.set('landmarks.occlusion', false);
    await settle(ctx);
    expect(api.get('palace-bridge').occluded).toBe(false);
    ctx.settings.reset('landmarks.occlusion');
  }, 120000);

  it('does not leak over repeated trips (levels, materials, collision)', async () => {
    const api = ctx.world.landmarks;
    const col = api.get('alexander-column');
    // the baseline at the same spot as the end of each trip, settled twice so that whatever the test before
    // left behind (levels, fades) is gone first; nothing within the mid range there
    moveCamera(ctx, col.x, 1.7, col.z + 6000);
    await settle(ctx);
    await settle(ctx);
    const before = api.stats();
    expect(before.near).toBe(0);
    expect(before.loading).toBe(0);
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

  it('publishes the statue anchors of the Summer Garden in world metres', () => {
    const a = ctx.world.landmarks.anchors('statue');
    expect(a.length).toBe(91);
    for (const x of a) {
      expect(Number.isFinite(x.x) && Number.isFinite(x.z) && Number.isFinite(x.yaw)).toBe(true);
      expect(x.w).toBeGreaterThan(0.5);
      // in the garden (planar about e 930..1230, n 370..950)
      expect(x.x).toBeGreaterThan(900);
      expect(x.x).toBeLessThan(1250);
      expect(-x.z).toBeGreaterThan(350);
      expect(-x.z).toBeLessThan(960);
    }
    expect(ctx.world.landmarks.anchors('nothing')).toEqual([]);
  });

  it('shows the levels of the sculpted Ceres at her own distances (meta.nearTo, meta.midTo)', async () => {
    const api = ctx.world.landmarks;
    const id = 'summer-garden-statues-ceres';
    const { x, z } = api.get(id);
    for (const [distance, level] of [[2, 'near'], [20, 'mid'], [125, 'far'], [3000, 'far']]) {
      moveCamera(ctx, x, 1.7, z + distance);
      expect(await settle(ctx)).toBeGreaterThanOrEqual(0);
      expect(api.get(id).shown).toBe(level);
    }
  }, 60000);

  it('builds the seasonal models again when the day crosses their dates, and only those, without a gap', async () => {
    expect(seasonKey([112, 297], 20)).toBe(0);
    expect(seasonKey([112, 297], 180)).toBe(1);
    expect(seasonKey([112, 297], 330)).toBe(0);
    expect(seasonKey(null, 180)).toBe(-1);
    const api = ctx.world.landmarks;
    const seasonal = api.ids.filter((id) => api.get(id).meta.seasons);
    expect(seasonal.filter((id) => id.startsWith('summer-garden-statues-')).sort()).toEqual(GROUPS.map((g) => `summer-garden-statues-${g.key}`).sort());
    expect(seasonal).toContain('summer-garden-statues-ceres');
    moveCamera(ctx, 0, 1.7, 5000); // far away: the far levels only
    await settle(ctx);
    const farOf = (id) => api.root.getObjectByName(`landmark:${id}`).children.filter((c) => c.name === `${id}:far`);
    const tris = (id) => farOf(id)[0].geometry.index.count / 3;
    const id = 'summer-garden-statues-a';
    expect(ctx.env.dayOfYear).toBe(172);
    const summer = tris(id);
    const before = api.stats().builds;
    ctx.env.dayOfYear = 20; // the plank cases are on
    for (let i = 0; i < 400; i++) {
      system.update(0.1, ctx);
      for (const s of seasonal) expect(farOf(s).length).toBeGreaterThanOrEqual(1); // never without a far level
      await new Promise((r) => setTimeout(r, 0));
      if (i > 3 && ctx.workers.pending === 0) break;
    }
    await settle(ctx);
    expect(api.stats().builds - before).toBe(seasonal.length); // nothing else was built
    for (const s of seasonal) expect(farOf(s).length).toBe(1); // the old level is gone
    const winter = tris(id);
    expect(winter).not.toBe(summer);
    // a day in the same season changes nothing; back in summer the marble returns
    ctx.env.dayOfYear = 30;
    await settle(ctx);
    expect(api.stats().builds - before).toBe(seasonal.length);
    ctx.env.dayOfYear = 172;
    await settle(ctx);
    expect(tris(id)).toBe(summer);
    expect(api.stats().builds - before).toBe(2 * seasonal.length);
  });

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
