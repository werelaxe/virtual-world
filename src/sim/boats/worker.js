/**
 * Worker side of the boats system: the fairway survey and the vessel models. DOM-free; runs inside a Web Worker
 * through `src/workers/tasks/boats.js` (`ctx.workers.call('boats.fairway', args)`, `'boats.models'`).
 */
import { fetchVwz } from '../../core/vwz.js';
import { Fairway } from './fairway.js';
import { makeLanes } from './lanes.js';
import { buildLinks } from './links.js';

/**
 * Worker task: read the water, the bridges and the banks along the routes out of the chunk files, lay the lanes
 * (fairway.js) and the ways to the stations and piers beside them (links.js).
 * @param {Object} a
 * @param {Object} a.input lanes.js fairwayInput result @param {Object} a.places where boats go in this city (`boats` of the city module)
 * @param {Object<string, string>} a.urls absolute URL per chunk key @param {number} a.chunkTiles tiles per chunk side
 * @param {number} a.tileSize @param {number} [a.curb] @param {number} [a.waterLevel]
 * @param {Object} [a.field] the shore field of the water system: `{data, width, height, minE, maxN, pixel}`
 * @returns {Promise<{plan: Object, links: Object, failed: string[], tiles: number, ms: number[]}>}
 */
export async function fairway(a) {
  const F = new Fairway({ tileSize: a.tileSize, curb: a.curb ?? 0.15, waterLevel: a.waterLevel ?? -2.6, field: a.field || null });
  const t0 = performance.now();
  const byChunk = new Map();
  for (const [i, j] of a.input.tiles) {
    const k = Math.floor(i / a.chunkTiles) + '_' + Math.floor(j / a.chunkTiles);
    if (!a.urls[k]) continue;
    if (!byChunk.has(k)) byChunk.set(k, []);
    byChunk.get(k).push([i, j]);
  }
  const failed = [];
  let tiles = 0;
  // a few at a time: each decoded chunk is dropped as soon as it is read
  const keys = [...byChunk.keys()];
  for (let q = 0; q < keys.length; q += 4) {
    const part = keys.slice(q, q + 4);
    const got = await Promise.all(part.map((k) => fetchVwz(a.urls[k]).catch(() => null)));
    got.forEach((c, m) => {
      if (!c || !c.tiles) {
        failed.push(part[m]);
        return;
      }
      for (const [i, j] of byChunk.get(part[m])) {
        const t = c.tiles[i + '_' + j];
        if (!t) continue;
        F.addTile(i, j, t);
        tiles++;
      }
    });
  }
  const t1 = performance.now();
  const plan = F.plan(a.input);
  const t2 = performance.now();
  const lanes = makeLanes(plan, a.input, a.places);
  const links = buildLinks({
    lanes,
    stations: plan.stations,
    pier: plan.moored.find((m) => m.key === 'meteor-pier') || null,
    pier2: plan.moored.find((m) => m.key === 'catamaran-pier') || null,
    isWater: (x, z) => F.water.at(x, z),
    bridges: F.bridges.values(),
    guests: plan.moored.filter((m) => m.days),
  });
  const t3 = performance.now();
  return { plan, links, failed, tiles, ms: [t1 - t0, t2 - t1, t3 - t2].map(Math.round) };
}

/**
 * Worker task: build the models of every vessel type (models.js) at every level of detail.
 * @returns {Object<string, import('./models.js').VesselModel[]>}
 */
export async function models() {
  const { buildModel, LEVELS } = await import('./models.js');
  const { TYPE_LIST } = await import('./types.js');
  const out = {};
  for (const t of TYPE_LIST) out[t.id] = Array.from({ length: LEVELS }, (_, lod) => buildModel(t, lod));
  return out;
}
