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
 */
import { meshFromData } from '../meshdata.js';
import { cityGround } from '../roads/cityGround.js';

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
  return [
    {
      id: 'ground',
      lods,
      async build(tile, lod, env) {
        const res = await groundTask(ctx, tile, lod, env);
        if (!res || !res.land) return null;
        // nothing reads the arrays again (heights come from `query`): only the GPU keeps them; a second build
        // of the level that is shown (its arrays gone) keeps the mesh on screen
        if (!res.land.index) return tile.objects.get('ground') || null;
        return meshFromData(res.land, tiles.materials.land, { name: 'land', slot: 'land', receiveShadow: true, release: true });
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
