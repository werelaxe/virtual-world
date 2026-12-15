/**
 * The `buildings` tile layer: every building and building part of a tile, built in a worker
 * (`tiles.buildings` -> src/world/geom/buildings.js; the facade system in src/world/facade/ lays the walls out
 * and writes them; its writer.js documents the vertex attributes).
 *
 * Three levels of detail:
 * - `mid` tiles: one mesh, a quad per wall, windows drawn by the shader;
 * - `near` tiles: one mesh, the flat level (a panel per floor with the windows drawn at their exact places,
 *   real ground floor openings, belts, cornices, balconies, bay windows);
 * - around the camera (setting `facade.reliefDistance`) the walls are replaced, a quarter of a tile at a time
 *   (125 m), by real relief: window reveals, surrounds, sandriks, cornice profiles, consoles, railings, doors
 *   in their recesses. One mesh (one draw call) per quarter; it casts shadows when `facade.reliefShadows` is
 *   on (iron is kept out of the shadow by `facadeDepthMaterial`). The flat mesh hides the walls of a quarter
 *   while its relief is shown: its index buffer is sorted by quarter, and the ranges still shown are copied to
 *   the front of the drawn index, so the flat mesh stays one draw call too.
 *
 * The same plan (src/world/facade/plan.js) feeds all three, so the window grid, the colours and every seeded
 * choice are identical at every distance.
 *
 * The worker result stays on the tile as `tile.results.get('buildings')`: `{ mesh, solids, stats }`; `solids`
 * (near LOD) feeds `ctx.world.collision` and the roofs of `ctx.world.ground`.
 * The material is `ctx.world.tiles.materials.building`.
 *
 * `ctx.world.tiles.getLayer('buildings').stats` counts the relief work: quarters shown, builds, worker
 * milliseconds, triangles and bytes on screen; `stats.tiles.near` / `stats.tiles.mid` count the whole-tile builds
 * since the start (number, worker milliseconds total and max, triangles and bytes built).
 */
import { Group, Mesh } from 'three';
import { geometryFromMeshData } from '../meshdata.js';
import { FACADE_ITEM_SIZES } from '../facade/writer.js';
import { facadeDepthMaterial } from '../facade/material.js';

const NONE = 0;
const LOADING = 1;
const SHOWN = 2;

function defineSettings(settings) {
  settings.define({
    key: 'facade.reliefDistance',
    label: 'Дальность рельефа фасадов',
    description:
      'В этом радиусе окна, наличники, карнизы, балконы и двери строятся настоящей геометрией; дальше они нарисованы на плоскости стены',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 400,
    step: 10,
    unit: 'м',
    default: 160,
    presets: { low: 0, medium: 100, high: 160, ultra: 260 },
  });
  settings.define({
    key: 'facade.reliefShadows',
    label: 'Тени от рельефа фасадов',
    description: 'Карнизы, балконы и эркеры вблизи отбрасывают собственные тени',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
}

function geometryOf(data) {
  const g = geometryFromMeshData(data, FACADE_ITEM_SIZES);
  if (g.attributes.aTrim) g.attributes.aTrim.normalized = true;
  return g;
}

let depthMaterial = null;

/**
 * Copy the index ranges of a near building mesh that stay drawn to the front of `dst`.
 * @param {Uint16Array|Uint32Array} src the original sorted index
 * @param {Uint16Array|Uint32Array} dst the index that is drawn (same length)
 * @param {number[]} cells `mesh.cells`: `[start, count]` of everything but walls, then of quarters 0..3
 * @param {number} mask bit `c` set: quarter `c` is shown as relief, its walls are left out
 * @returns {number} number of indices to draw
 */
export function compactIndex(src, dst, cells, mask) {
  let n = 0;
  const put = (s, count) => {
    if (count <= 0) return;
    dst.set(src.subarray(s, s + count), n);
    n += count;
  };
  put(cells[0], cells[1]);
  for (let c = 0; c < 4; c++) if (!(mask & (1 << c))) put(cells[2 + 2 * c], cells[3 + 2 * c]);
  return n;
}

function staticMesh(geometry, material, name, castShadow) {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  if (castShadow && name !== 'buildings') mesh.customDepthMaterial = depthMaterial || (depthMaterial = facadeDepthMaterial());
  mesh.userData.materialSlot = 'building';
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {Object} tiles the tile system (`ctx.world.tiles`)
 */
export function buildingsLayer(ctx, tiles) {
  defineSettings(ctx.settings);
  /** Near objects that are alive (built and not disposed). @type {Set<Object>} */
  const live = new Set();
  const stats = {
    quarters: 0, builds: 0, workerMs: 0, maxMs: 0, triangles: 0, bytes: 0,
    // whole-tile builds (worker milliseconds per level, triangles and bytes of the meshes built)
    tiles: { near: { n: 0, ms: 0, maxMs: 0, triangles: 0, bytes: 0 }, mid: { n: 0, ms: 0, maxMs: 0, triangles: 0, bytes: 0 } },
  };

  /** Distance from the camera to the walls of a quarter, metres (Infinity for a quarter without walls). */
  function distanceTo(st, c, cam) {
    const b = st.bounds;
    const o = c * 6;
    if (!(b[o] <= b[o + 3])) return Infinity;
    const ox = st.tile.origin.x;
    const oz = st.tile.origin.z;
    const dx = Math.max(ox + b[o] - cam.x, 0, cam.x - (ox + b[o + 3]));
    const dy = Math.max(b[o + 1] - cam.y, 0, cam.y - b[o + 4]);
    const dz = Math.max(oz + b[o + 2] - cam.z, 0, cam.z - (oz + b[o + 5]));
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Draw the flat mesh without the walls of the quarters that are shown as relief: the index ranges still
   * shown are copied, in order, to the front of the index buffer and the draw range ends after them.
   */
  function applyGroups(st) {
    const g = st.flat.geometry;
    const cells = st.cells;
    let mask = 0;
    for (let c = 0; c < 4; c++) if (st.q[c].state === SHOWN) mask |= 1 << c;
    if (mask === st.mask) return;
    st.mask = mask;
    const attr = g.index;
    const n = compactIndex(st.index0, attr.array, cells, mask);
    g.setDrawRange(0, n);
    if (attr.clearUpdateRanges) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n);
    }
    attr.needsUpdate = true;
  }

  function request(st, c, env) {
    const bytes = st.tile.bytes.slice();
    return ctx.workers.call(
      'tiles.buildings',
      { bytes, lod: 'near', relief: c },
      { transfer: [bytes.buffer], priority: env.priority, signal: env.signal },
    );
  }

  function attach(st, c, res) {
    const q = st.q[c];
    q.state = SHOWN;
    const mat = tiles.materials.building;
    const shadows = !!ctx.settings.get('facade.reliefShadows');
    if (res.shell) {
      q.shell = staticMesh(geometryOf(res.shell), mat, `relief ${c}`, shadows);
      st.group.add(q.shell);
      q.shell.updateMatrixWorld(true);
    }
    if (res.detail) {
      q.detail = staticMesh(geometryOf(res.detail), mat, `relief ${c} detail`, false);
      st.group.add(q.detail);
      q.detail.updateMatrixWorld(true);
    }
    q.triangles = ((res.shell && res.shell.triangles) || 0) + ((res.detail && res.detail.triangles) || 0);
    q.bytes = ((q.shell && q.shell.geometry.userData.bytes) || 0) + ((q.detail && q.detail.geometry.userData.bytes) || 0);
    stats.quarters++;
    stats.triangles += q.triangles;
    stats.bytes += q.bytes;
    stats.builds++;
    const ms = (res.stats && res.stats.ms) || 0;
    stats.workerMs += ms;
    if (ms > stats.maxMs) stats.maxMs = ms;
    applyGroups(st);
  }

  function release(q) {
    if (q.token) {
      ctx.engine.busy.end(q.token);
      q.token = 0;
    }
  }

  function drop(st, c) {
    const q = st.q[c];
    if (q.state === LOADING) {
      if (q.ac) q.ac.abort();
      if (q.job) q.job.cancel();
    } else if (q.state === SHOWN) {
      for (const m of [q.shell, q.detail]) {
        if (!m) continue;
        st.group.remove(m);
        m.geometry.dispose();
      }
      stats.quarters--;
      stats.triangles -= q.triangles;
      stats.bytes -= q.bytes;
    }
    release(q);
    q.state = NONE;
    q.shell = q.detail = q.ac = q.job = null;
    q.triangles = q.bytes = 0;
    if (!st.disposed) applyGroups(st);
  }

  /** Start the relief of a quarter of a tile that is on screen; it is swapped in by a scheduler job. */
  function start(st, c) {
    const q = st.q[c];
    q.state = LOADING;
    q.ac = new AbortController();
    q.token = ctx.engine.busy.begin('facade relief');
    const ac = q.ac;
    request(st, c, { priority: -st.tile.distance, signal: ac.signal }).then(
      (res) => {
        if (st.disposed || q.ac !== ac || ac.signal.aborted) return;
        q.job = ctx.scheduler.add(
          () => {
            q.job = null;
            if (st.disposed || q.ac !== ac) return;
            release(q);
            attach(st, c, res);
          },
          { priority: -st.tile.distance, label: `relief ${st.tile.key}/${c}` },
        );
      },
      (err) => {
        if (q.ac !== ac) return;
        release(q);
        // Keep the flat walls; LOADING stays set so that a broken quarter is not requested every frame.
        if (!err || err.name !== 'AbortError') console.error(`[buildings] relief of ${st.tile.key}/${c} failed:`, err);
        else q.state = NONE;
      },
    );
  }

  return {
    id: 'buildings',
    lods: ['near', 'mid'],
    stats,

    async build(tile, lod, env) {
      if (!tile.bytes) return null;
      const res = await tile.share(lod, 'buildings', () => {
        const bytes = tile.bytes.slice();
        return ctx.workers.call('tiles.buildings', { bytes, lod }, { transfer: [bytes.buffer], priority: env.priority, signal: env.signal });
      });
      if (!res || !res.mesh) return null;
      const ts = stats.tiles[lod];
      if (ts && !res.counted) {
        // a result shared by two layers of one tile is counted once
        res.counted = true;
        const ms = (res.stats && res.stats.ms) || 0;
        ts.n++;
        ts.ms += ms;
        if (ms > ts.maxMs) ts.maxMs = ms;
        ts.triangles += res.mesh.triangles || 0;
        let bytes = res.mesh.index ? res.mesh.index.byteLength : 0;
        for (const k in res.mesh.attributes) bytes += res.mesh.attributes[k].byteLength || 0;
        ts.bytes += bytes;
      }
      const mat = tiles.materials.building;
      if (lod !== 'near' || !res.mesh.cells) return staticMesh(geometryOf(res.mesh), mat, 'buildings', true);

      const group = new Group();
      group.name = 'buildings';
      group.matrixAutoUpdate = false;
      const flat = staticMesh(geometryOf(res.mesh), mat, 'buildings flat', true);
      group.add(flat);
      const st = {
        tile,
        group,
        flat,
        index0: flat.geometry.index.array.slice(),
        mask: 0,
        cells: res.mesh.cells,
        bounds: res.mesh.cellBounds,
        disposed: false,
        q: [0, 1, 2, 3].map(() => ({ state: NONE, shell: null, detail: null, ac: null, job: null, token: 0, triangles: 0, bytes: 0 })),
      };
      group.userData.facade = st;
      applyGroups(st);
      // A tile that appears next to the camera comes with its relief: no swap in front of the player.
      const dist = ctx.settings.get('facade.reliefDistance');
      const cam = ctx.camera.position;
      const wanted = [];
      for (let c = 0; c < 4; c++) if (distanceTo(st, c, cam) < dist) wanted.push(c);
      if (wanted.length) {
        const results = await Promise.all(wanted.map((c) => request(st, c, env)));
        for (let k = 0; k < wanted.length; k++) attach(st, wanted[k], results[k]);
      }
      live.add(st);
      return group;
    },

    /** Called by the tile system every frame: keep the relief ring around the camera. */
    update() {
      if (!live.size) return;
      const dist = ctx.settings.get('facade.reliefDistance');
      const keep = dist > 0 ? dist * 1.15 + 15 : 0;
      const cam = ctx.camera.position;
      const shadows = !!ctx.settings.get('facade.reliefShadows');
      for (const st of live) {
        if (!st.group.parent) continue; // built, not on screen yet
        for (let c = 0; c < 4; c++) {
          const q = st.q[c];
          const d = distanceTo(st, c, cam);
          if (q.state === NONE) {
            if (d < dist) start(st, c);
          } else if (d >= keep) drop(st, c);
          else if (q.shell) q.shell.castShadow = shadows;
        }
      }
    },

    dispose(object) {
      const st = object.userData && object.userData.facade;
      if (st) {
        st.disposed = true;
        live.delete(st);
        for (let c = 0; c < 4; c++) drop(st, c);
      }
      object.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    },
  };
}
