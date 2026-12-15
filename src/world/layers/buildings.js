/**
 * The `buildings` tile layer: one mesh per tile with every building and building part, built in a worker
 * (`tiles.buildings` -> src/world/geom/buildings.js, where the vertex attributes are documented).
 *
 * The worker result stays on the tile as `tile.results.get('buildings')`: `{ mesh, solids, stats }`; `solids`
 * (near LOD) feeds `ctx.world.collision` and the roofs of `ctx.world.ground`.
 * The material is `ctx.world.tiles.materials.building`.
 */
import { meshFromData } from '../meshdata.js';

/**
 * @param {import('../../core/engine.js').Ctx} ctx
 * @param {Object} tiles the tile system (`ctx.world.tiles`)
 */
export function buildingsLayer(ctx, tiles) {
  return {
    id: 'buildings',
    lods: ['near', 'mid'],
    async build(tile, lod, env) {
      if (!tile.bytes) return null;
      const res = await tile.share(lod, 'buildings', () => {
        const bytes = tile.bytes.slice();
        return ctx.workers.call('tiles.buildings', { bytes, lod }, { transfer: [bytes.buffer], priority: env.priority, signal: env.signal });
      });
      if (!res || !res.mesh) return null;
      return meshFromData(res.mesh, tiles.materials.building, { name: 'buildings', slot: 'building', castShadow: true });
    },
  };
}
