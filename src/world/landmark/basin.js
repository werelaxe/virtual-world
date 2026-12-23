/**
 * Water a landmark model needs where the map has land. The ground of the city is level, so a stair down to the river cannot
 * be drawn into it: the map paves over the great stair of the Palace Pier. A model names the area in `meta.basin`, a list
 * of rings in its own frame (`[[[x, z], ...]]`); there the land, the paving and the roadway of the tile become part
 * of the river before any system sees them, and the model draws what stands in it: stairs, landings, the walls round it
 * (`palace-pier-lions.js`). The embankment draws neither wall nor parapet along the outline of a basin (`tile.basins`).
 *
 * Pure; the worker of the tiles calls `carveTile` right after `stripTile` (`tiles.loadChunk`), the state comes with the
 * broadcast `landmark.setup`.
 */
import { difference, intersection, union } from '../roads/clipping.js';

/** `{ ring: [[e, n], ...] }` in planar metres. */
let basins = [];
let tileSize = 250;

/** @param {{basins?: {ring: number[][]}[], tileSize?: number}} state */
export function setBasins(state) {
  basins = ((state && state.basins) || []).filter((b) => b && Array.isArray(b.ring) && b.ring.length > 2);
  if (state && state.tileSize > 0) tileSize = state.tileSize;
}

/** The basins of a model in planar metres. @param {Object} meta @param {{x: number, z: number, cos: number, sin: number}} frame */
export function basinsOf(meta, frame) {
  return (meta.basin || []).map((ring) => ({ ring: ring.map(([x, z]) => [frame.x + x * frame.cos + z * frame.sin, -(frame.z - x * frame.sin + z * frame.cos)]) }));
}

/**
 * Turn the basins that reach a decoded tile (docs/data-format.md) into water. Changes and returns the tile; `tile.basins`
 * keeps their outlines, tile centimetres. @param {Object} tile @param {string} key `"i_j"`
 */
export function carveTile(tile, key) {
  if (!tile || !basins.length) return tile;
  const sep = key.indexOf('_'), ox = Number(key.slice(0, sep)) * tileSize, on = Number(key.slice(sep + 1)) * tileSize, S = tileSize * 100;
  for (const b of basins) {
    const p = b.ring.map(([e, n]) => [Math.round((e - ox) * 100), Math.round((n - on) * 100)]), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    if (Math.max(...xs) <= 0 || Math.max(...ys) <= 0 || Math.min(...xs) >= S || Math.min(...ys) >= S) continue;
    let area = 0;
    p.forEach((q, i) => { const r = p[(i + 1) % p.length]; area += q[0] * r[1] - r[0] * q[1]; });
    const ring = (area > 0 ? p : p.slice().reverse()).flat(), here = intersection([[ring]], [[[0, 0, S, 0, S, S, 0, S]]]);
    if (!here.length) continue;
    if (Array.isArray(tile.land)) tile.land = difference(tile.land, here);
    for (const k of ['areas', 'roads']) {
      if (Array.isArray(tile[k])) tile[k] = tile[k].flatMap((a) => (a && Array.isArray(a.p) && a.p.length && intersection([a.p], here).length ? difference([a.p], here).map((q) => ({ ...a, p: q })) : [a]));
    }
    // one sheet with the river it opens to
    const water = (tile.water = tile.water || []), w = water.findIndex((a) => a && Array.isArray(a.p) && a.p.length && intersection([a.p], here).length);
    if (w < 0) water.push(...here.map((q) => ({ k: 'river', p: q })));
    else water.splice(w, 1, ...union([water[w].p, ...here]).map((q) => ({ ...water[w], p: q })));
    (tile.basins = tile.basins || []).push(ring);
  }
  return tile;
}
