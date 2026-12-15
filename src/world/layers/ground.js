/**
 * The ground tile layers, all drawn from one worker task per tile and level (`tiles.ground` ->
 * src/world/geom/terrain.js):
 *
 * - `ground`: raised land with kerb faces and embankment walls, and the roadway (near: two meshes, so a road
 *   system can restyle the roadway on its own; mid: one mesh);
 * - `areas`: area overlays on the land, a decal at `DecalLevel.AREA`;
 * - `water`: a plain water surface at `waterLevel`: a placeholder. A water system registers its own layer
 *   with the id `water` and this one is gone.
 * The bridge decks of the same task are drawn by the `bridges` system (src/world/bridgesLayer.js).
 *
 * The task result stays on the tile as `tile.results.get('ground')`: `{ land, road, areas, water, bridges,
 * query, stats }`; `query` feeds `ctx.world.ground`.
 */
import { Group } from 'three';
import { meshFromData } from '../meshdata.js';
import { DecalLevel, setupDecalMesh } from '../../core/decal.js';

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
  return tile.share(lod, 'ground', () => {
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
        if (!res || (!res.land && !res.road)) return null;
        const m = tiles.materials;
        const land = res.land ? meshFromData(res.land, m.land, { name: 'land', slot: 'land' }) : null;
        const road = res.road ? meshFromData(res.road, m.road, { name: 'road', slot: 'road' }) : null;
        if (land && !road) return land;
        const group = new Group();
        group.name = 'ground';
        group.matrixAutoUpdate = false;
        if (land) group.add(land);
        if (road) group.add(road);
        return group;
      },
    },
    {
      id: 'areas',
      lods,
      async build(tile, lod, env) {
        const res = await groundTask(ctx, tile, lod, env);
        if (!res || !res.areas) return null;
        const mesh = meshFromData(res.areas, tiles.materials.area, { name: 'areas', slot: 'area' });
        return setupDecalMesh(mesh, DecalLevel.AREA);
      },
    },
    {
      id: 'water',
      lods,
      async build(tile, lod, env) {
        const res = await groundTask(ctx, tile, lod, env);
        if (!res || !res.water) return null;
        return meshFromData(res.water, tiles.materials.water, { name: 'water', slot: 'water' });
      },
    },
  ];
}
