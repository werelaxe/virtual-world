/**
 * The ground tile layers, all drawn from one worker task per tile and level (`tiles.ground` ->
 * src/world/geom/terrain.js):
 *
 * - `ground`: one mesh with everything that is ground: pavements and their zones, areas, the roadway, kerb
 *   faces, embankment walls (material `land`, surfaces drawn by src/world/roads/groundShader.js);
 * - `water`: a plain water surface at `waterLevel`: a placeholder. A water system registers its own layer
 *   with the id `water` and this one is gone.
 * The bridge decks of the same task are drawn by the `bridges` system (src/world/bridgesLayer.js); markings,
 * kerb stones, rails and the small things of the street by the `roads` system (src/world/roads.js).
 *
 * The task result stays on the tile as `tile.results.get('ground')`: `{ land, road: null, areas: null, water,
 * bridges, query, stats }`; `query` feeds `ctx.world.ground`.
 *
 * The `ground` of the mid tiles is drawn in batches (src/world/facade/midBatch.js, the pool of the mid buildings):
 * 70-100 mid tiles are in view at street level, and one mesh each cost as many draw calls for a few thousand
 * triangles apiece. A mid tile's object is an empty group while its geometry is in a batch (one multi-draw call per
 * batch, culled per tile); the mesh it was made from stays under the group, hidden, until the tile is shown, so that
 * the tile system counts its bytes against the upload allowance, and draws it itself when it cannot be batched.
 * The batches use the same material (`tiles.materials.land`: the ground shader has the `USE_BATCHING` path through
 * `worldPosExt`), receive shadows, cast none and are drawn only by the main camera (the water reflection leaves the
 * ground out anyway).
 */
import { Group } from 'three';
import { meshFromData, releaseAfterUpload } from '../meshdata.js';
import { cityGround } from '../roads/cityGround.js';
import { MidBatches } from '../facade/midBatch.js';

/** Vertices per ground batch (22 bytes each: about 6 MB): a mid ground tile has 2-40 thousand. */
const GROUND_BATCH_VERTICES = 262144;

/** The mid ground pool: no shadows cast, swapped by `tiles.setMaterial('land')`. */
class GroundBatches extends MidBatches {
  _make(maxI) {
    const b = super._make(maxI);
    b.mesh.castShadow = false;
    b.mesh.receiveShadow = true;
    b.mesh.userData.materialSlot = 'land';
    return b;
  }
}

let setupDone = null;

/**
 * The shared ground task of a tile.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {import('../tiles.js').Tile} tile
 * @param {'near'|'mid'} lod
 * @param {{signal: AbortSignal, priority: number}} env
 * @returns {Promise<Object|null>} result of `buildTerrain`, null for a tile without content
 */
export function groundTask(ctx, tile, lod, env) {
  if (!tile.bytes) return Promise.resolve(null);
  return tile.share(lod, 'ground', async () => {
    // The city rules of the ground reach every worker once, before the first tile.
    if (!setupDone) setupDone = ctx.workers.broadcast('tiles.groundSetup', { special: cityGround(ctx.city.id).ground });
    await setupDone;
    const bytes = tile.bytes.slice();
    return ctx.workers.call(
      'tiles.ground',
      { bytes, lod, i: tile.i, j: tile.j },
      { transfer: [bytes.buffer], priority: env.priority, signal: env.signal },
    );
  });
}

/**
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {Object} tiles the tile system (`ctx.world.tiles`)
 * @returns {Object[]} layers for `tiles.registerLayer`
 */
export function groundLayers(ctx, tiles) {
  const lods = ['near', 'mid'];
  const batches = new GroundBatches(tiles.root, tiles.materials.land, { camera: ctx.camera, vertices: GROUND_BATCH_VERTICES, name: 'ground mid' });
  let warned = false;

  /** A mid tile: an empty group, its ground in a batch while it is in the scene (or drawn by its own mesh). */
  function midObject(tile, res) {
    const obj = new Group();
    obj.name = 'land';
    obj.matrixAutoUpdate = false;
    const mesh = meshFromData(res.land, tiles.materials.land, { name: 'land', slot: 'land', receiveShadow: true });
    mesh.visible = false;
    obj.add(mesh);
    const m = { res, mesh, handle: null };
    obj.userData.midGround = m;
    obj.addEventListener('added', () => {
      if (m.handle) return;
      if (!m.mesh) {
        if (!warned) console.warn('[ground] a mid tile was shown again after its arrays were released');
        warned = true;
        return;
      }
      if (m.mesh.visible) return; // drawn by itself
      batches.material = tiles.materials.land;
      m.handle = batches.add(m.mesh.geometry, tile.origin.x, tile.origin.z);
      if (m.handle) {
        // the batch has its own copy: the mesh, and the arrays of the memoised worker result, go
        m.mesh.geometry.dispose();
        m.mesh.removeFromParent();
        m.mesh = null;
        const data = m.res.land;
        data.attributes = {};
        data.index = null;
        return;
      }
      // too big or another layout for a batch: drawn by itself, its arrays let go once uploaded
      m.mesh.visible = true;
      m.mesh.material = tiles.materials.land;
      releaseAfterUpload(m.mesh.geometry, m.res.land);
      m.mesh.updateMatrixWorld(true);
    });
    obj.addEventListener('removed', () => {
      if (m.handle) batches.remove(m.handle);
      m.handle = null;
    });
    return obj;
  }

  return [
    {
      id: 'ground',
      lods,
      stats: batches.stats,
      async build(tile, lod, env) {
        const res = await groundTask(ctx, tile, lod, env);
        if (!res || !res.land) return null;
        // nothing reads the arrays again (heights come from `query`): only the GPU keeps them; a second build
        // of the level that is shown (its arrays gone) keeps the mesh on screen
        if (!res.land.index) return tile.objects.get('ground') || null;
        if (lod === 'mid') return midObject(tile, res);
        return meshFromData(res.land, tiles.materials.land, { name: 'land', slot: 'land', receiveShadow: true, release: true });
      },
      dispose(object) {
        const m = object.userData && object.userData.midGround;
        if (m) {
          if (m.handle) batches.remove(m.handle);
          m.handle = null;
          m.mesh = null;
        }
        object.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
        });
      },
    },
    {
      id: 'water',
      lods,
      async build(tile, lod, env) {
        const res = await groundTask(ctx, tile, lod, env);
        if (!res || !res.water) return null;
        if (!res.water.index) return tile.objects.get('water') || null;
        return meshFromData(res.water, tiles.materials.water, { name: 'water', slot: 'water', release: true });
      },
    },
  ];
}
