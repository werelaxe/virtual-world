/**
 * Embankments: the stone frame of the water, registered by the water system as the tile layer `embankments`.
 *
 * Per tile a worker builds (build.js) the granite walls with their crown stone, the solid parapet of the Neva,
 * grass banks, descents, and the lists of railing bays and pedestals, which are drawn through the shared
 * railing set (railings.js). Parapets and railings stop the player (`ctx.world.collision`), the steps and
 * landings of the descents are ground (`ctx.world.ground`).
 *
 * Which bank gets what is decided in rules.js (street.md 7.2-7.4). The barriers of the data format that carry
 * `wt: 1` are mapped embankment walls and railings: this system draws all of those, a barrier system must skip
 * them.
 */
import { Mesh, Group } from 'three';
import { geometryFromMeshData } from '../meshdata.js';
import { getRailings } from './railings.js';
import { stoneBatches, midStoneObject, disposeMidStone } from './midBatch.js';

function defineSettings(settings) {
  settings.define({
    key: 'embankments.railingDistance',
    label: 'Дальность оград набережных',
    description: 'До этого расстояния видны решётки и тумбы набережных',
    category: 'Вода',
    type: 'range',
    min: 60,
    max: 800,
    step: 20,
    unit: 'м',
    default: 300,
    presets: { low: 120, medium: 200, high: 300, ultra: 500 },
  });
  settings.define({
    key: 'embankments.detailDistance',
    label: 'Дальность кованых решёток',
    description: 'Ближе этого расстояния решётки рисуются настоящей геометрией, дальше — плоским узором',
    category: 'Вода',
    type: 'range',
    min: 10,
    max: 120,
    step: 5,
    unit: 'м',
    default: 45,
    presets: { low: 20, medium: 30, high: 45, ultra: 70 },
  });
}

/**
 * @param {import('../../core/engine.js').Ctx} ctx
 * @returns {Promise<{update: Function, dispose: Function, railings: Object}>}
 */
export async function initEmbankments(ctx) {
  defineSettings(ctx.settings);
  const tiles = ctx.world.tiles;
  const city = ctx.city;
  const railings = await getRailings(ctx);
  const T = city.tileSize;
  let serial = 0;
  const offs = [];

  const applyDistances = () => {
    const d = railings.distances.embankment;
    d.cards = ctx.settings.get('embankments.railingDistance');
    d.posts = d.cards;
    d.detail = Math.min(d.cards, ctx.settings.get('embankments.detailDistance'));
    railings.refresh();
  };
  applyDistances();
  offs.push(ctx.settings.onChange('embankments.railingDistance', applyDistances));
  offs.push(ctx.settings.onChange('embankments.detailDistance', applyDistances));

  offs.push(
    tiles.registerLayer({
      id: 'embankments',
      lods: ['near', 'mid'],
      async build(tile, lod, env) {
        if (!tile.bytes) return null;
        const bytes = tile.bytes.slice();
        const res = await ctx.workers.call(
          'waterfront.embankments',
          { bytes, lod, i: tile.i, j: tile.j, tileSize: T, curbHeight: city.curbHeight, waterLevel: city.waterLevel },
          { transfer: [bytes.buffer], priority: env.priority, signal: env.signal },
        );
        if (!res || (!res.mesh && !res.bays.length && !res.posts.length)) return null;
        let obj;
        if (res.mesh && lod === 'mid') {
          // the mid ring: drawn in batches, not one call per tile (midBatch.js)
          obj = midStoneObject(stoneBatches(ctx, railings.stone, false), geometryFromMeshData(res.mesh, { aEmb: 3 }), tile.origin, { name: 'embankments', castShadow: false });
          obj.userData.stats = res.stats;
          return obj;
        } else if (res.mesh) {
          obj = new Mesh(geometryFromMeshData(res.mesh, { aEmb: 3 }), railings.stone);
          obj.castShadow = lod === 'near';
          obj.receiveShadow = true;
        } else obj = new Group();
        obj.name = 'embankments';
        obj.matrixAutoUpdate = false;
        if (lod === 'near') {
          const id = `e:${tile.key}:${++serial}`;
          obj.userData.sourceId = id;
          obj.userData.stats = res.stats;
          const ox = tile.origin.x;
          const oz = tile.origin.z;
          railings.setSource(id, { ox, oz, bays: res.bays, posts: res.posts, group: 'embankment' });
          if (res.segGrid || res.triGrid) tiles.query.addSolids(id, ox, oz, res.segs, res.segGrid, res.tris, res.triGrid);
        }
        return obj;
      },
      dispose(object) {
        const id = object.userData.sourceId;
        if (id) {
          railings.removeSource(id);
          tiles.query.removeSolids(id);
        }
        if (object.userData.midStone) disposeMidStone(object, stoneBatches(ctx, railings.stone, false));
        if (object.geometry) object.geometry.dispose();
      },
    }),
  );

  return {
    railings,
    update() {
      railings.update();
    },
    dispose() {
      for (const off of offs) off();
      offs.length = 0;
    },
  };
}
