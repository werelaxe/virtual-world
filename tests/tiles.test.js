import { describe, it, expect, vi, afterEach } from 'vitest';
import { BufferGeometry, Group, Mesh, PerspectiveCamera, Scene } from 'three';
import { Tiles, LOD_NEAR, LOD_MID } from '../src/world/tiles.js';
import { Events } from '../src/core/events.js';
import { Busy } from '../src/core/engine.js';
import { Scheduler } from '../src/core/scheduler.js';

/**
 * The tile state machine of src/world/tiles.js without a renderer or workers: a city of 17 x 17 tiles of
 * 250 m, a chunk store that answers at once (or fails, when a test says so), the real scheduler, events and
 * busy counter, and a clock the test moves by hand.
 */
const T = 250;
const R = 8;
const encoder = new TextEncoder();
const tick = () => new Promise((r) => setTimeout(r, 0));

function harness(o = {}) {
  let clock = 0;
  const settings = {
    v: { 'tiles.nearDistance': o.near || 300, 'tiles.midDistance': o.mid || 800 },
    get(k) {
      return this.v[k];
    },
  };
  const city = {
    tileSize: T,
    tileRange: { iMin: -R, iMax: R, jMin: -R, jMax: R },
    hasTile: (i, j) => Math.abs(i) <= R && Math.abs(j) <= R,
    tileKeyAt: (x, z) => `${Math.floor(x / T)}_${Math.floor(-z / T)}`,
  };
  const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 10000);
  camera.position.set(125, 1.7, -125); // the middle of tile 0_0, looking north
  const events = new Events();
  const log = [];
  events.on('*', (p, type) => {
    if (type === 'tile:loaded') log.push(['loaded', p.key, p.lod, p.prevLod]);
    else if (type === 'tile:unloaded') log.push(['unloaded', p.key, p.lod, p.nextLod]);
    else if (type === 'tiles:ready') log.push(['ready', p.ms]);
  });
  const h = {
    /** (i, j) -> Error to fail the chunk of that tile, or null */
    failing: null,
    asked: [],
  };
  const chunks = {
    async tileBytes(i, j) {
      h.asked.push(`${i}_${j}`);
      await tick();
      const err = h.failing && h.failing(i, j);
      if (err) throw err;
      return encoder.encode(JSON.stringify({ i, j }));
    },
    clear() {},
  };
  const scheduler = new Scheduler({ budgetMs: 1000 });
  const ctx = { city, settings, camera, scene: new Scene(), events, engine: { busy: new Busy() }, scheduler, workers: { size: 1 } };
  const tiles = new Tiles(ctx, { chunks, materials: {}, now: () => clock });
  Object.assign(h, {
    ctx,
    tiles,
    camera,
    log,
    settings,
    advance(ms) {
      clock += ms;
    },
    get now() {
      return clock;
    },
    async frame(n = 1) {
      for (let k = 0; k < n; k++) {
        camera.updateMatrixWorld();
        tiles.update();
        scheduler.flush();
        for (let m = 0; m < 6; m++) await tick();
      }
    },
    /** Frames until nothing is loading, waiting or being built late. */
    async settle(max = 60) {
      for (let k = 0; k < max; k++) {
        await h.frame();
        let busy = tiles._inflight > 0 || tiles._late > 0 || scheduler.pending > 0;
        for (const t of tiles._tiles.values()) if (t._ready) busy = true;
        if (!busy && !tiles._dirty) return;
      }
      throw new Error('tiles did not settle');
    },
    /** Objects of a layer that are in the scene. */
    inScene(id) {
      const found = [];
      tiles.root.traverse((obj) => {
        if (obj.userData.layer === id) found.push(obj);
      });
      return found;
    },
    /** Level of every tile within reach, by the documented rule (no hysteresis): key -> 'near' | 'mid'. */
    expected() {
      const out = new Map();
      const c = camera.position;
      const near = settings.v['tiles.nearDistance'];
      const mid = Math.max(settings.v['tiles.midDistance'], near + T);
      const up = Math.max(0, c.y - 40);
      for (let i = -R; i <= R; i++) {
        for (let j = -R; j <= R; j++) {
          const dx = Math.max(i * T - c.x, 0, c.x - (i + 1) * T);
          const dz = Math.max(-(j + 1) * T - c.z, 0, c.z + j * T);
          const d = Math.hypot(dx, dz, up);
          if (d < near) out.set(`${i}_${j}`, LOD_NEAR);
          else if (d < mid) out.set(`${i}_${j}`, LOD_MID);
        }
      }
      return out;
    },
    /** What is shown: key -> level. */
    shown() {
      const out = new Map();
      tiles.forEach((t) => out.set(t.key, t.lod));
      return out;
    },
  });
  return h;
}

/**
 * A layer that records what it built and what it was asked to dispose. `gate(tile, lod)` may return a promise
 * the build waits for.
 */
function testLayer(id, lods, o = {}) {
  const made = [];
  const disposed = [];
  const layer = {
    id,
    lods,
    build(tile, lod) {
      if (o.keep && tile.objects.get(id)) return tile.objects.get(id);
      const obj = new Group();
      obj.name = `${id} ${tile.key} ${lod}`;
      obj.userData.layer = id;
      made.push(obj);
      const wait = o.gate && o.gate(tile, lod);
      return wait ? wait.then(() => obj) : obj;
    },
    dispose(obj) {
      disposed.push(obj);
    },
  };
  return Object.assign(layer, { made, disposed });
}

/** Promises the test opens one by one: `gate(tile)` returns one per call while `closed`. */
function gates() {
  const open = [];
  const g = {
    closed: true,
    filter: () => true,
    gate(tile, lod) {
      if (!g.closed || !g.filter(tile, lod)) return null;
      return new Promise((resolve) => open.push(resolve));
    },
    get waiting() {
      return open.length;
    },
    release() {
      g.closed = false;
      for (const r of open.splice(0)) r();
    },
  };
  return g;
}

const sameSet = (a, b) => expect(new Set(a)).toEqual(new Set(b));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Tiles: streaming', () => {
  it('shows the tiles around the camera at two levels and stays busy until they are on screen', async () => {
    const h = harness();
    const a = testLayer('a', [LOD_NEAR, LOD_MID]);
    h.tiles.registerLayer(a);
    await h.frame();
    expect(h.tiles.stats.pending).toBe(h.expected().size);
    expect(h.ctx.engine.busy.labels()).toEqual(['tiles']);
    await h.settle();
    expect(h.shown()).toEqual(h.expected());
    const s = h.tiles.stats;
    expect(s.near).toBe([...h.expected().values()].filter((l) => l === LOD_NEAR).length);
    expect(s.near).toBe(9); // the 3 x 3 block (the next ring starts 375 m away)
    expect(s.mid).toBe(h.expected().size - s.near);
    expect(s).toMatchObject({ pending: 0, nearPending: 0, failed: 0, loading: 0, commits: h.expected().size });
    expect(h.ctx.engine.busy.count).toBe(0);
    // one object per tile, in its group, and the group in the scene
    expect(h.inScene('a').length).toBe(h.expected().size);
    h.tiles.forEach((t) => {
      expect(t.objects.get('a').parent).toBe(t.group);
      expect(t.group.parent).toBe(h.tiles.root);
      expect(t.group.position.x).toBe(t.i * T);
      expect(t.group.position.z).toBe(0 - t.j * T);
    });
    // every tile was loaded once; `tiles:ready` came once, after the last one
    expect(h.log.filter((e) => e[0] === 'loaded').length).toBe(h.expected().size);
    expect(h.log.filter((e) => e[0] === 'ready').length).toBe(1);
    expect(h.log[h.log.length - 1][0]).toBe('ready');
    // queries
    expect(h.tiles.lodOf(0, 0)).toBe(LOD_NEAR);
    expect(h.tiles.lodAt(125 + T * 2, -125)).toBe(LOD_MID);
    expect(h.tiles.isShown(R, R)).toBe(false);
    expect(h.tiles.at(10, -10).key).toBe('0_0');
    expect(JSON.parse(new TextDecoder().decode(h.tiles.get(1, 1).bytes))).toEqual({ i: 1, j: 1 });
    expect(h.tiles.get(1, 1).data).toEqual({ i: 1, j: 1 });
  });

  it('changes level with hysteresis: unloaded (old) before loaded (new), and far tiles go', async () => {
    const h = harness();
    const a = testLayer('a', [LOD_NEAR, LOD_MID]);
    h.tiles.registerLayer(a);
    await h.settle();
    const nearObj = h.tiles.get(1, 0).objects.get('a');
    expect(h.tiles.lodOf(1, 0)).toBe(LOD_NEAR); // 125 m away
    expect(h.tiles.lodOf(3, 0)).toBe(LOD_MID); // 625 m

    // 325 m: past the near radius, inside its hysteresis (x 1.1 + 20 m = 350 m): stays near
    h.camera.position.x = -75;
    await h.settle();
    expect(h.tiles.lodOf(1, 0)).toBe(LOD_NEAR);
    // 375 m: goes to mid
    h.log.length = 0;
    h.camera.position.x = -125;
    await h.settle();
    expect(h.tiles.lodOf(1, 0)).toBe(LOD_MID);
    const changes = h.log.filter((e) => e[1] === '1_0');
    expect(changes).toEqual([
      ['unloaded', '1_0', LOD_NEAR, LOD_MID],
      ['loaded', '1_0', LOD_MID, LOD_NEAR],
    ]);
    expect(a.disposed).toContain(nearObj);
    // 3_0 at 875 m: past the mid radius (800), inside its hysteresis (x 1.06 + 30 = 878 m): stays
    expect(h.tiles.lodOf(3, 0)).toBe(LOD_MID);
    h.log.length = 0;
    h.camera.position.x = -135; // 885 m: gone
    await h.settle();
    expect(h.tiles.lodOf(3, 0)).toBe(null);
    expect(h.tiles.get(3, 0)).toBe(undefined);
    expect(h.log.filter((e) => e[1] === '3_0')).toEqual([['unloaded', '3_0', LOD_MID, null]]);
    // whatever is not shown any more was disposed by its layer, exactly once
    expect(a.disposed.length).toBe(new Set(a.disposed).size);
    expect(a.made.length - a.disposed.length).toBe(h.inScene('a').length);
    // everything the rule wants is shown at least at its level (the hysteresis only ever keeps more)
    for (const [key, lod] of h.expected()) {
      const shown = h.tiles.getByKey(key).lod;
      expect(shown, key).toBe(lod === LOD_MID && shown === LOD_NEAR ? LOD_NEAR : lod);
    }
  });

  it('counts distances in 3D above the roofs', async () => {
    const h = harness();
    h.tiles.registerLayer(testLayer('a', [LOD_NEAR, LOD_MID]));
    h.camera.position.y = 540; // 500 m above the 40 m line: nothing is within the near radius of 300 m
    await h.settle();
    expect(h.tiles.stats.near).toBe(0);
    expect(h.tiles.lodOf(0, 0)).toBe(LOD_MID);
    expect(h.shown()).toEqual(h.expected());
  });

  it('a tile that is no longer wanted while it loads is dropped, and what it built is disposed', async () => {
    const h = harness();
    const g = gates();
    const a = testLayer('a', [LOD_NEAR, LOD_MID], { gate: g.gate });
    h.tiles.registerLayer(a);
    await h.frame(3);
    expect(g.waiting).toBeGreaterThan(0);
    h.camera.position.x = 7 * T + 125; // the east edge of the city: the tiles around the origin are not wanted
    await h.frame();
    g.release();
    await h.settle();
    expect(h.tiles.get(0, 0)).toBe(undefined);
    expect(h.shown()).toEqual(h.expected());
    expect(a.made.length - a.disposed.length).toBe(h.inScene('a').length);
    expect(h.inScene('a').length).toBe(h.expected().size);
  });
});

describe('Tiles: upload allowance', () => {
  it('a tile bigger than one frame of upload goes alone, and the next frames pay it back before another is shown', async () => {
    const h = harness();
    const allowance = 768 * 1024; // scheduler budget 1 ms
    h.ctx.scheduler.budgetMs = 1;
    // every tile hands over 2.5 frames of upload
    h.tiles.registerLayer({
      id: 'big',
      lods: [LOD_NEAR, LOD_MID],
      build(tile) {
        const g = new BufferGeometry();
        g.userData.bytes = 2.5 * allowance;
        const m = new Mesh(g);
        m.userData.layer = 'big';
        return m;
      },
      dispose() {},
    });
    const loadedAt = [];
    let frame = 0;
    h.ctx.events.on('tile:loaded', () => loadedAt.push(frame));
    for (; frame < 400 && (h.tiles.stats.pending + h.tiles._inflight > 0 || frame < 2); frame++) await h.frame();
    expect(h.shown()).toEqual(h.expected());
    const n = h.expected().size;
    expect(loadedAt.length).toBe(n);
    // one tile per frame at most, and two frames without a tile after each (2.5 frames of upload each)
    for (let k = 1; k < loadedAt.length; k++) expect(loadedAt[k] - loadedAt[k - 1]).toBeGreaterThanOrEqual(3);
    // ... but not slower than that: the allowance is paid off frame by frame
    expect(loadedAt[n - 1] - loadedAt[0]).toBeLessThanOrEqual(3 * (n - 1) + 2);
  });

  it('small tiles share a frame up to the allowance', async () => {
    const h = harness();
    const allowance = 768 * 1024;
    h.ctx.scheduler.budgetMs = 1;
    h.tiles.registerLayer({
      id: 'small',
      lods: [LOD_NEAR, LOD_MID],
      build() {
        const g = new BufferGeometry();
        g.userData.bytes = allowance / 4;
        return new Mesh(g);
      },
      dispose() {},
    });
    const perFrame = new Map();
    let frame = 0;
    h.ctx.events.on('tile:loaded', () => perFrame.set(frame, (perFrame.get(frame) || 0) + 1));
    for (; frame < 200 && (h.tiles.stats.pending + h.tiles._inflight > 0 || frame < 2); frame++) await h.frame();
    expect(h.shown()).toEqual(h.expected());
    expect(Math.max(...perFrame.values())).toBe(4);
  });
});

describe('Tiles: layers', () => {
  it('a late layer is built for the tiles already shown, at its levels only', async () => {
    const h = harness();
    h.tiles.registerLayer(testLayer('a', [LOD_NEAR, LOD_MID]));
    await h.settle();
    const late = testLayer('late', [LOD_NEAR]);
    h.tiles.registerLayer(late);
    expect(h.tiles._late).toBeGreaterThan(0); // the engine stays busy while late builds run
    await h.settle();
    h.tiles.forEach((t) => expect(!!t.objects.get('late'), t.key).toBe(t.lod === LOD_NEAR));
    expect(h.inScene('late').length).toBe(h.tiles.stats.near);
    expect(h.tiles.layerIds()).toEqual(['a', 'late']);
    expect(h.tiles.getLayer('late')).toBe(late);
  });

  it('a layer that hands back its shown object keeps it across a change of level', async () => {
    const h = harness();
    const k = testLayer('k', [LOD_NEAR, LOD_MID], { keep: true });
    h.tiles.registerLayer(k);
    await h.settle();
    const obj = h.tiles.get(1, 0).objects.get('k');
    h.camera.position.x = -125; // 1_0 goes to mid
    await h.settle();
    expect(h.tiles.lodOf(1, 0)).toBe(LOD_MID);
    expect(h.tiles.get(1, 0).objects.get('k')).toBe(obj);
    expect(k.disposed).not.toContain(obj);
    expect(obj.parent).toBe(h.tiles.get(1, 0).group);
  });

  it('a layer removed while its builds run leaves nothing behind; its own dispose gets every object', async () => {
    const h = harness();
    const base = testLayer('base', [LOD_NEAR, LOD_MID]);
    const g = gates();
    g.filter = (tile) => tile.i >= 2; // the east of the ring is slow, the rest is shown at once
    const slow = testLayer('slow', [LOD_NEAR, LOD_MID], { gate: g.gate });
    h.tiles.registerLayer(base);
    const off = h.tiles.registerLayer(slow);
    for (let k = 0; k < 20 && h.tiles.stats.near + h.tiles.stats.mid < h.expected().size - 12; k++) await h.frame();
    expect(g.waiting).toBeGreaterThan(0);
    expect(h.inScene('slow').length).toBeGreaterThan(0);
    off();
    expect(h.inScene('slow').length).toBe(0);
    g.release();
    await h.settle();
    expect(h.shown()).toEqual(h.expected());
    expect(h.inScene('slow').length).toBe(0);
    h.tiles.forEach((t) => expect(t.objects.has('slow')).toBe(false));
    sameSet(slow.disposed, slow.made);
    expect(slow.disposed.length).toBe(slow.made.length); // once each
    expect(h.inScene('base').length).toBe(h.expected().size);
    expect(h.tiles.layerIds()).toEqual(['base']);
  });

  it('replacing a layer: every object is disposed by the layer that built it, also a build that returns late', async () => {
    const h = harness();
    const g = gates();
    g.filter = (tile) => tile.i >= 2;
    const oldLayer = testLayer('x', [LOD_NEAR, LOD_MID], { gate: g.gate });
    h.tiles.registerLayer(oldLayer);
    for (let k = 0; k < 20 && h.tiles.stats.near + h.tiles.stats.mid < h.expected().size - 12; k++) await h.frame();
    expect(g.waiting).toBeGreaterThan(0);
    const newLayer = testLayer('x', [LOD_NEAR]); // the replacement draws at near only
    h.tiles.registerLayer(newLayer);
    g.release();
    await h.settle();
    sameSet(oldLayer.disposed, oldLayer.made);
    expect(newLayer.disposed.length).toBe(0);
    h.tiles.forEach((t) => {
      const obj = t.objects.get('x');
      if (t.lod === LOD_NEAR) expect(newLayer.made).toContain(obj);
      else expect(obj).toBe(undefined);
    });
    expect(h.inScene('x').length).toBe(h.tiles.stats.near);
    // and on the way out, the new layer disposes its own
    h.tiles.dispose();
    sameSet(newLayer.disposed, newLayer.made);
    expect(oldLayer.disposed.length).toBe(oldLayer.made.length);
  });

  it('one failing layer does not keep a tile from showing', async () => {
    const h = harness();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.tiles.registerLayer(testLayer('a', [LOD_NEAR, LOD_MID]));
    h.tiles.registerLayer({ id: 'broken', lods: [LOD_NEAR], build: () => Promise.reject(new Error('no luck')) });
    await h.settle();
    expect(h.shown()).toEqual(h.expected());
    expect(errors).toHaveBeenCalledTimes(1); // reported once, not once per tile
  });
});

describe('Tiles: failures', () => {
  it('a tile that cannot be loaded is retried after growing waits, becomes a hole, and recovers', async () => {
    const h = harness();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.failing = (i, j) => (i === 0 && j === 0 ? new Error('HTTP 404') : null);
    const a = testLayer('a', [LOD_NEAR, LOD_MID]);
    h.tiles.registerLayer(a);
    const tries = () => h.asked.filter((k) => k === '0_0').length;
    await h.settle();
    // first failure: still pending (the engine waits for the second try), retried after 5 s
    expect(tries()).toBe(1);
    expect(h.tiles.lodOf(0, 0)).toBe(null);
    expect(h.tiles.stats).toMatchObject({ pending: 1, nearPending: 1, failed: 0 });
    expect(h.ctx.engine.busy.count).toBe(1);
    h.advance(4999);
    await h.frame(3);
    expect(tries()).toBe(1);
    h.advance(1);
    await h.settle();
    // second failure: a hole, the engine may go idle; next try after 10 s more
    expect(tries()).toBe(2);
    expect(h.tiles.stats).toMatchObject({ pending: 0, failed: 1 });
    expect(h.ctx.engine.busy.count).toBe(0);
    expect(h.log.filter((e) => e[0] === 'ready').length).toBe(1);
    h.advance(9999);
    await h.frame(3);
    expect(tries()).toBe(2);
    h.advance(1);
    await h.settle();
    expect(tries()).toBe(3);
    // the cause is logged once, not on every try
    expect(errors).toHaveBeenCalledTimes(1);
    // the file is back
    h.failing = null;
    h.advance(20000);
    await h.settle();
    expect(tries()).toBe(4);
    expect(h.tiles.lodOf(0, 0)).toBe(LOD_NEAR);
    expect(h.tiles.stats).toMatchObject({ pending: 0, failed: 0 });
    expect(h.shown()).toEqual(h.expected());
  });

  it('honours the retry time of a failed chunk when it is later than its own', async () => {
    const h = harness();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.failing = (i, j) => {
      if (i !== 0 || j !== 0) return null;
      const err = new Error('chunk 0_0 is failing');
      err.retryAt = h.now + 30000;
      return err;
    };
    h.tiles.registerLayer(testLayer('a', [LOD_NEAR, LOD_MID]));
    await h.settle();
    expect(h.tiles.get(0, 0)._retryAt).toBe(30000);
    h.advance(29999);
    await h.frame(3);
    expect(h.asked.filter((k) => k === '0_0').length).toBe(1);
  });
});
