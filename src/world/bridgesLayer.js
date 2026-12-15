/**
 * Bridge decks (system `bridges`): registers the `bridges` tile layer.
 *
 * The deck of every BridgePiece is built with the ground of its tile (src/world/geom/terrain.js): the top
 * follows the shared deck profile (src/world/bridges.js), cut along the axis every few metres, with sides down
 * to the deck thickness, an underside, and a plain parapet wherever the deck edge stands above what is next to
 * it. Parapets are obstacles for `ctx.world.collision` (from the deck side); the deck surface is ground for
 * `ctx.world.ground` (`surfaceAt(...).type === 'deck'`).
 *
 * The material is `ctx.world.tiles.materials.bridge`; vertices carry `aGround.x` = 6 deck top, 7 side and
 * underside, 8 parapet (GROUND_KIND in geom/terrain.js), so a later pass can dress them differently.
 */
import { meshFromData } from './meshdata.js';
import { groundTask } from './layers/ground.js';

let off = null;

export default {
  id: 'bridges',
  deps: ['tiles'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  init(ctx) {
    const tiles = ctx.world.tiles;
    if (!tiles) throw new Error('the bridges system needs the tiles system');
    off = tiles.registerLayer({
      id: 'bridges',
      lods: ['near', 'mid'],
      async build(tile, lod, env) {
        const res = await groundTask(ctx, tile, lod, env);
        if (!res || !res.bridges) return null;
        return meshFromData(res.bridges, tiles.materials.bridge, { name: 'bridges', slot: 'bridge', castShadow: true });
      },
    });
  },

  update() {},

  dispose() {
    if (off) off();
    off = null;
  },
};
