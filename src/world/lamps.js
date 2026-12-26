/**
 * Street lamps (system `lamps`, `ctx.world.lamps`, `ctx.world.lampLight`, `ctx.world.lampPosts`): a lamp at every
 * `lamp` prop of the data, of the type docs/style/street.md 6.2-6.3 gives for the street tier and the place
 * (Nevsky's double-armed posts, crook-necked posts of the squares, wall lanterns of the old narrow streets,
 * cable-hung lamps between the facades, park globes and torch posts, Soviet masts and concrete poles, the
 * trolleybus poles that carry lamp and span wire together, door lamps in the courtyards), their light on the
 * ground and on the facades at night, and the overhead hardware the wire system hangs its wires on.
 *
 * - Placement runs in a worker per tile (`lamps.tile`, src/workers/tasks/lamps.js -> lamps/place.js) from the
 *   tile data, the facade plan (src/world/facade/zones.js) and the trolleybus and tram lines of the nav data
 *   (wires/contact.js). It returns lamp records (catalog.js `LAMP_STRIDE`), light records with their rays to the
 *   first wall (`LIGHT_STRIDE`, `RAYS`), wire spans (`SPAN_STRIDE`, wires/kinds.js), the posts the flower
 *   baskets may hang on and the house edges near its border; when a tile arrives, its rays and those of its
 *   placed neighbours are shortened against each other's border edges (place.js `clipRays`), so that no pool
 *   leaks through a house of the next tile.
 * - Drawing (lamps/batch.js): two levels of detail, each a handful of instanced meshes whose vertices come from
 *   a texture (one draw call per size class), plus one batch of glow sprites for the lit heads. Heads glow
 *   through `uLampsOn`, each street at its own moment (life.md 10.1).
 * - Light (lamps/light.js): a camera-following top-down light map, applied to the tile materials (and, with the
 *   setting `lamps.lightAll`, to every lit material of the scene) through a shader extension; car headlights
 *   come in through `addSource`.
 *
 * ## API
 *
 * ```js
 * ctx.world.lampLight.apply(material);          // add the lamp light to a lit material (idempotent)
 * const h = ctx.world.lampLight.addSource({ x, y, z, color: 0xffd9a0, intensity: 200, radius: 18 });
 * h.set({ x, y, z }); h.remove();               // see lamps/light.js for cones (headlights)
 * ctx.world.lampPosts.has(x, z);                // a lamp post stands at this world point
 * ctx.world.lampPosts.at(x, z);                 // where the post of the lamp prop at (x, z) stands now ({x, z}
 *                                               // or null): posts moved off their prop spot (flower baskets)
 * ctx.world.lampPosts.partners(x, z, r, (x, z, yaw) => {}); // posts added without a prop (Nevsky's pairs)
 * ctx.world.lamps.tiles;                        // Map key -> {lamps, lights, rays, spans, posts, stats}
 * ctx.world.lamps.version;                      // changes whenever a tile's lamps come or go
 * ```
 */
import { Group, Vector2 } from 'three';
import { LampLevel, HaloBatch, lampUniforms } from './lamps/batch.js';
import { LampLight } from './lamps/light.js';
import { LAMP_STRIDE, TYPES } from './lamps/catalog.js';
import { contactLines, linesForTile } from './wires/contact.js';
import { clipRays, POST_STRIDE, GLOW_STRIDE } from './lamps/place.js';
import { cityGardens } from './vegetation/gardens.js';

/** Light map sizes (fine, coarse texels) of the setting `lamps.light`. */
const LIGHT_SIZES = [
  [0, 0],
  [512, 256],
  [1024, 512],
  [1024, 1024],
  [2048, 1024],
];

const SETTINGS = [
  {
    key: 'lamps.distance',
    label: 'Дальность фонарей',
    description: 'До какого расстояния рисуются столбы и кронштейны фонарей (огни видны и дальше)',
    category: 'Графика',
    type: 'range',
    min: 100,
    max: 800,
    step: 10,
    unit: 'м',
    default: 350,
    presets: { low: 180, medium: 260, high: 350, ultra: 500 },
  },
  {
    key: 'lamps.detail',
    label: 'Подробные фонари',
    description: 'До какого расстояния фонари рисуются со всеми завитками литья',
    category: 'Графика',
    type: 'range',
    min: 30,
    max: 250,
    step: 10,
    unit: 'м',
    default: 110,
    presets: { low: 60, medium: 90, high: 110, ultra: 160 },
  },
  {
    key: 'lamps.light',
    label: 'Свет фонарей',
    description: 'Качество световых пятен фонарей на мостовой и фасадах ночью',
    category: 'Графика',
    type: 'select',
    options: [
      { value: 0, label: 'Выкл.' },
      { value: 1, label: 'Низкое' },
      { value: 2, label: 'Среднее' },
      { value: 3, label: 'Высокое' },
      { value: 4, label: 'Ультра' },
    ],
    default: 3,
    presets: { low: 1, medium: 2, high: 3, ultra: 4 },
  },
  {
    key: 'lamps.lightRange',
    label: 'Дальность света фонарей',
    description: 'Радиус вокруг игрока, в котором свет фонарей рисуется подробно; дальше он грубее',
    category: 'Графика',
    type: 'range',
    min: 80,
    max: 400,
    step: 10,
    unit: 'м',
    default: 170,
    presets: { low: 120, medium: 150, high: 170, ultra: 240 },
  },
  {
    key: 'lamps.lightAll',
    label: 'Фонари освещают машины и людей',
    description: 'Свет фонарей и фар ложится не только на дома и мостовую, но и на всё остальное',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: true, medium: true, high: true, ultra: true }, // (without it people are black figures on a lit pavement)
  },
  {
    key: 'lamps.floods',
    label: 'Лампы над дверями во дворах',
    description: 'Светильники над парадными и в подворотнях; без них дворы совсем тёмные',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  },
];

/** Metres the camera moves before the instance lists are rebuilt. */
const REBUILD_STEP = 6;

let S = null;

const _px = new Vector2();
const EMPTY = new Float32Array(0);
/** The glow of a bridge lantern: its radius, and the distance from which it fades in (over as much again), metres. */
const GLOW_RADIUS = 0.9;
const GLOW_NEAR = 80;

const sys = {
  id: 'lamps',
  deps: ['tiles'],
  after: ['nav', 'transit', 'landmarks', 'bridges'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    const { settings, events } = ctx;
    for (const d of SETTINGS) settings.define(d);
    const tiles = ctx.world.tiles;
    const T = ctx.city.tileSize;

    const models = await ctx.workers.call('lamps.models', { width: 512 }, { priority: 100 });
    const gardens = cityGardens(ctx.city.id).gardens.map((g) => ({ id: g.id, ring: g.ring }));
    await ctx.workers.broadcast('lamps.setup', { style: ctx.city.style, tileSize: T, gardens });

    const root = new Group();
    root.name = 'lamps';
    root.matrixAutoUpdate = false;
    ctx.scene.add(root);

    const shared = lampUniforms(ctx.env);
    const near = new LampLevel(models.near, shared, { name: 'near', limits: [200, 600], capacity: 256, shadows: true });
    const mid = new LampLevel(models.mid, shared, { name: 'mid', limits: [40], capacity: 1024, shadows: false });
    const halos = new HaloBatch(shared, 2048);
    for (const m of near.meshes) root.add(m);
    for (const m of mid.meshes) root.add(m);
    root.add(halos.mesh);

    const sizes = LIGHT_SIZES[settings.get('lamps.light')] || LIGHT_SIZES[3];
    const light = new LampLight(ctx, { fine: sizes[0] || 1024, coarse: sizes[1] || 1024 });
    light.setQuality(sizes[0], sizes[1]);
    light.fineHalf = settings.get('lamps.lightRange');
    light.apply(near.material);
    light.apply(mid.material);

    S = {
      ctx,
      root,
      near,
      mid,
      halos,
      light,
      models,
      records: new Map(),
      list: [],
      jobs: new Map(),
      gen: 1,
      version: 1,
      built: -1,
      lastX: 1e9,
      lastY: 0,
      lastZ: 1e9,
      distance: settings.get('lamps.distance'),
      detail: settings.get('lamps.detail'),
      floods: !!settings.get('lamps.floods'),
      lightAll: !!settings.get('lamps.lightAll'),
      sweep: 0,
      contact: null,
      off: [],
      stats: { tiles: 0, lamps: 0, lights: 0, spans: 0, near: 0, mid: 0, halos: 0, tris: 0, calls: 0, placeMs: 0, byType: {} },
    };
    if (ctx.world.nav) {
      try {
        S.contact = contactLines(ctx.world.nav, { tileSize: T });
      } catch (err) {
        console.warn('[lamps] no contact lines:', err && err.message);
        S.contact = null;
      }
    }

    const layer = {
      id: 'lamps',
      lods: ['near', 'mid'],
      build(tile, lod, env) {
        if (!tile.bytes) return null;
        return place(tile, (env && env.priority) || 0);
      },
    };
    S.layer = layer;

    S.off.push(
      events.on('tile:unloaded', (e) => {
        if (e.nextLod) return;
        drop(e.key);
      }),
    );
    S.off.push(settings.onChange('lamps.distance', (v) => ((S.distance = v), (S.built = -1))));
    S.off.push(settings.onChange('lamps.detail', (v) => ((S.detail = v), (S.built = -1))));
    S.off.push(
      settings.onChange('lamps.light', (v) => {
        const z = LIGHT_SIZES[v] || LIGHT_SIZES[3];
        S.light.setQuality(z[0], z[1]);
      }),
    );
    S.off.push(settings.onChange('lamps.lightRange', (v) => (S.light.fineHalf = v)));
    S.off.push(settings.onChange('lamps.lightAll', (v) => (S.lightAll = !!v)));
    S.off.push(
      settings.onChange('lamps.floods', (v) => {
        S.floods = !!v;
        replaceAll();
      }),
    );

    S.offLayer = tiles.registerLayer(layer);

    const LL = light;
    ctx.world.lampLight = {
      apply: (m) => LL.apply(m),
      applied: (m) => LL.applied(m),
      applyTree: (root) => LL.applyTree(root),
      addSource: (p) => LL.addSource(p),
      updateSource: (h, p) => LL.updateSource(h, p),
      removeSource: (h) => LL.removeSource(h),
      setMask: (fn) => LL.setMask(fn),
      get stats() {
        return LL.stats;
      },
      /** The LampLight object itself (lamps/light.js), for debugging. */
      _impl: LL,
    };
    ctx.world.lampPosts = {
      get version() {
        return S ? S.version : 0;
      },
      /** True when a lamp post stands within `r` metres of a world point (false while its tile is not placed). */
      has(x, z, r = 0.6) {
        if (!S) return false;
        for (let di = -1; di <= 1; di++) {
          for (let dj = -1; dj <= 1; dj++) {
            const rec = S.records.get(`${Math.floor(x / T) + di}_${Math.floor(-z / T) + dj}`);
            if (!rec) continue;
            const p = rec.posts;
            for (let k = 0; k < p.length; k += POST_STRIDE) if (Math.abs(p[k + 2] - x) < r && Math.abs(p[k + 3] - z) < r) return true;
          }
        }
        return false;
      },
      /**
       * Where the post of the lamp prop at a world point stands now: the placement moves some posts off their prop
       * spot (Nevsky's twin posts walk along the kerb to face their partner, a pole walks to its span wire), and
       * whatever hangs on a post (flower baskets) goes with it. Null when no post belongs to a prop within `r`
       * metres (a wall lamp, a cable pendant, a tile not placed yet).
       * @param {number} x @param {number} z world metres of the prop
       * @param {number} [r]
       * @param {{x: number, z: number}} [out]
       * @returns {{x: number, z: number} | null}
       */
      at(x, z, r = 0.6, out = { x: 0, z: 0 }) {
        if (!S) return null;
        const rec = S.records.get(`${Math.floor(x / T)}_${Math.floor(-z / T)}`);
        if (!rec) return null;
        const p = rec.posts;
        for (let k = 0; k < p.length; k += POST_STRIDE) {
          if (Math.abs(p[k] - x) < r && Math.abs(p[k + 1] - z) < r) {
            out.x = p[k + 2];
            out.z = p[k + 3];
            return out;
          }
        }
        return null;
      },
      /**
       * The posts added without a lamp prop (Nevsky's partners across the avenue, place.js `_pairs`) within `r`
       * metres of a world point: `fn(x, z, yaw)` for each. They have no prop of the data to hang flower baskets
       * on, so the vegetation asks for them here.
       * @param {number} x @param {number} z @param {number} r
       * @param {(x: number, z: number, yaw: number) => void} fn
       * @returns {number} how many
       */
      partners(x, z, r, fn) {
        if (!S) return 0;
        let n = 0;
        const r2 = r * r;
        for (const rec of S.records.values()) {
          const p = rec.posts;
          for (let k = 0; k < p.length; k += POST_STRIDE) {
            if (!p[k + 4]) continue;
            const dx = p[k + 2] - x;
            const dz = p[k + 3] - z;
            if (dx * dx + dz * dz > r2) continue;
            fn(p[k + 2], p[k + 3], p[k + 5]);
            n++;
          }
        }
        return n;
      },
    };
    ctx.world.lamps = {
      tiles: S.records,
      get version() {
        return S ? S.version : 0;
      },
      /** Counters for the debug overlay and `--stats`. */
      stats() {
        return S ? { ...S.stats, light: { ...LL.stats } } : null;
      },
    };
  },

  update(dt, ctx) {
    if (!S) return;
    const cam = ctx.camera.position;
    const lampsOn = ctx.env.uniforms.uLampsOn.value || 0;
    const moved = Math.abs(cam.x - S.lastX) + Math.abs(cam.z - S.lastZ) + Math.abs(cam.y - S.lastY) > REBUILD_STEP;
    if (moved || S.built !== S.version) rebuild(cam);
    // the glow sprites keep a couple of pixels whatever the screen
    ctx.renderer.getDrawingBufferSize(_px);
    const fov = ctx.camera.isPerspectiveCamera ? ctx.camera.fov : 60;
    S.halos.uniforms.uHaloPxPerUnit.value = _px.y / (2 * Math.tan(((fov * Math.PI) / 180) * 0.5));
    S.halos.mesh.visible = lampsOn > 0.001 && S.halos.count > 0;
    // the light: the tile materials always, everything else with the setting
    const M = ctx.world.tiles.materials;
    for (const k in M) if (M[k]) S.light.apply(M[k]);
    if (S.lightAll) {
      S.sweep -= dt;
      if (S.sweep <= 0) {
        S.sweep = 1.5;
        S.light.applyTree(ctx.scene);
      }
    }
    S.light.update(cam, S.list, S.version);
  },

  dispose() {
    if (!S) return;
    const ctx = S.ctx;
    for (const f of S.off) f();
    if (S.offLayer) S.offLayer();
    for (const j of S.jobs.values()) j.ac.abort();
    S.near.dispose();
    S.mid.dispose();
    S.halos.dispose();
    S.light.dispose();
    S.root.removeFromParent();
    if (ctx.world.lampLight) ctx.world.lampLight = null;
    if (ctx.world.lampPosts) ctx.world.lampPosts = null;
    if (ctx.world.lamps) ctx.world.lamps = null;
    S = null;
  },
};

/** Place the lamps of one tile (once per tile and generation; the level of the tile does not matter). */
async function place(tile, priority) {
  const key = tile.key;
  const rec = S.records.get(key);
  if (rec && rec.gen === S.gen) return null;
  const running = S.jobs.get(key);
  if (running && running.gen === S.gen) {
    await running.promise.catch(() => {});
    return null;
  }
  if (running) running.ac.abort();
  const ctx = S.ctx;
  const ac = new AbortController();
  const gen = S.gen;
  const bytes = tile.bytes.slice();
  const wires = S.contact ? linesForTile(S.contact, tile.i, tile.j) : null;
  const transfer = [bytes.buffer];
  if (wires) transfer.push(wires.pts.buffer, wires.offs.buffer, wires.pair.buffer, wires.primary.buffer);
  const job = { gen, ac, promise: null };
  job.promise = ctx.workers
    .call('lamps.tile', { bytes, i: tile.i, j: tile.j, wires, floods: S.floods, cableDensity: 1 }, { transfer, signal: ac.signal, priority: priority - 2 })
    .then((res) => {
      if (!S || S.jobs.get(key) !== job) return;
      S.jobs.delete(key);
      if (gen !== S.gen) return;
      add(key, tile.i, tile.j, gen, res);
    })
    .catch((err) => {
      if (S && S.jobs.get(key) === job) S.jobs.delete(key);
      if (err && err.name === 'AbortError') return;
      console.warn(`[lamps] tile ${key}:`, err && err.message);
    });
  S.jobs.set(key, job);
  await job.promise;
  return null;
}

function add(key, i, j, gen, res) {
  const old = S.records.get(key);
  if (old) forget(old);
  const rec = {
    key,
    i,
    j,
    gen,
    lamps: res.lamps,
    lights: res.lights,
    rays: res.rays,
    spans: res.spans,
    posts: res.posts,
    bridgeGlow: res.bridgeGlow || EMPTY,
    border: res.border || null,
    stats: res.stats,
  };
  // the pools stop at the houses of the neighbouring tiles too (place.js clipRays), both ways
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const nb = S.records.get(`${i + di}_${j + dj}`);
      if (!nb || nb === old) continue;
      clipRays(rec.lights, rec.rays, nb.border);
      clipRays(nb.lights, nb.rays, rec.border);
    }
  }
  S.records.set(key, rec);
  S.list.push(rec);
  const st = S.stats;
  st.tiles++;
  st.lamps += rec.lamps.length / LAMP_STRIDE;
  st.lights += res.stats.lights || 0;
  st.spans += res.stats.spans || 0;
  st.placeMs += res.stats.ms || 0;
  for (const k in res.stats.byType || {}) st.byType[k] = (st.byType[k] || 0) + res.stats.byType[k];
  S.version++;
}

function forget(rec) {
  const st = S.stats;
  st.tiles--;
  st.lamps -= rec.lamps.length / LAMP_STRIDE;
  st.lights -= rec.stats.lights || 0;
  st.spans -= rec.stats.spans || 0;
  for (const k in rec.stats.byType || {}) st.byType[k] -= rec.stats.byType[k];
  const at = S.list.indexOf(rec);
  if (at >= 0) S.list.splice(at, 1);
}

function drop(key) {
  const job = S && S.jobs.get(key);
  if (job) {
    job.ac.abort();
    S.jobs.delete(key);
  }
  const rec = S && S.records.get(key);
  if (!rec) return;
  forget(rec);
  S.records.delete(key);
  S.version++;
}

/** Place every shown tile again (a setting that changes the placement). */
function replaceAll() {
  S.gen++;
  for (const j of S.jobs.values()) j.ac.abort();
  S.jobs.clear();
  S.ctx.world.tiles.registerLayer(S.layer); // registering again builds the shown tiles again
}

/** Fill the instance lists of both levels and the glow sprites from the camera position. */
function rebuild(cam) {
  S.lastX = cam.x;
  S.lastY = cam.y;
  S.lastZ = cam.z;
  S.built = S.version;
  const D = S.distance;
  const D2 = D * D;
  const N2 = Math.min(S.detail, D) ** 2;
  const T = S.ctx.city.tileSize;
  const near = S.near;
  const mid = S.mid;
  const halos = S.halos;
  near.begin();
  mid.begin();
  halos.begin();
  for (const rec of S.list) {
    // the lanterns of the bridges: the columns are the railing kit's and glow of themselves nearby; from afar
    // they are a string of lights across the river
    const G = rec.bridgeGlow;
    for (let o = 0; o < G.length; o += GLOW_STRIDE) {
      const d = Math.hypot(G[o] - cam.x, G[o + 1] - cam.y, G[o + 2] - cam.z);
      const f = Math.min(1, (d - GLOW_NEAR) / GLOW_NEAR);
      if (f > 0) halos.addGlow(G, o, GLOW_RADIUS * f);
    }
    const L = rec.lamps;
    const n = L.length / LAMP_STRIDE;
    if (!n) continue;
    // whole tile beyond the posts' reach: glow sprites only
    const tx = Math.max(rec.i * T - cam.x, 0, cam.x - (rec.i + 1) * T);
    const tz = Math.max(-(rec.j + 1) * T - cam.z, 0, cam.z + rec.j * T);
    const far = tx * tx + tz * tz > D2;
    for (let k = 0; k < n; k++) {
      const o = k * LAMP_STRIDE;
      halos.add(L, o, 1);
      if (far) continue;
      const dx = L[o] - cam.x;
      const dy = L[o + 1] + 4 - cam.y;
      const dz = L[o + 2] - cam.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < N2) near.add(L, o);
      else if (d2 < D2) mid.add(L, o);
    }
  }
  near.end();
  mid.end();
  halos.end();
  const a = near.stats();
  const b = mid.stats();
  const st = S.stats;
  st.near = a.count;
  st.mid = b.count;
  st.halos = halos.count;
  st.tris = Math.round(a.tris + b.tris + halos.count * 2);
  st.calls = a.calls + b.calls + (halos.count ? 1 : 0);
}

export default sys;
export { TYPES };
