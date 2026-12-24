/**
 * Worker task of the landmark system: fetch and unpack the start table (src/world/landmark/startFormat.js). Apart from
 * `landmark.js`, which brings the whole modelling kit with it.
 */
import { openStart } from '../../world/landmark/startFormat.js';
import { buildItemGrid } from '../../world/geom/grid.js';

/** @param {{url: string}} args @returns {Promise<Object>} the table, the walls and roofs of every far level with their grids */
export async function read({ url }) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return withGrids(await openStart(await res.arrayBuffer()));
}

/** The item grids `buildLandmark` makes for the collision (build.js). */
export function withGrids(table) {
  for (const m of table.models) {
    for (const f of m.far) {
      if (typeof f !== 'object') continue;
      const { segs, tris } = f.collision;
      f.collision.segGrid = buildItemGrid(segs, segs.length / 6, 6, 0, 1, 2, 2, 8);
      f.collision.triGrid = buildItemGrid(tris, tris.length / 9, 9, 0, 2, 3, 3, 8);
    }
  }
  return table;
}
