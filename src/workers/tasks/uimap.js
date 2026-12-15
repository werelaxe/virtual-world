/**
 * Worker task of the interface map (`src/ui/mapData.js`): building footprints of the whole city as flat typed
 * arrays, so that the map never parses or walks the far file on the main thread.
 * Called as `ctx.workers.call('uimap.footprints', { url, tileSize })`.
 */
import { fetchVwz } from '../../core/vwz.js';

const ERA = { historic: 0, soviet: 1, modern: 2 };

/**
 * Read `far.vwz` (docs/data-format.md) and return the outer ring of every volume.
 *
 * Result: tile `t` has indices `tiles[2t], tiles[2t + 1]` and owns the polygons
 * `tileStart[t] .. tileStart[t + 1] - 1`; polygon `p` owns the vertices `polyStart[p] .. polyStart[p + 1] - 1`;
 * vertex `v` is at world `x = coords[2v]`, `z = coords[2v + 1]` (metres; z = −north); `era[p]` is 0 historic,
 * 1 soviet, 2 modern.
 * @param {{url: string, tileSize?: number}} args `url`: absolute URL of the far file (`ctx.city.dataUrl('far.vwz')`)
 * @returns {Promise<{tiles: Int16Array, tileStart: Uint32Array, polyStart: Uint32Array, coords: Float32Array, era: Uint8Array}>}
 */
export async function footprints(args) {
  const far = await fetchVwz(args.url);
  const T = args.tileSize || 250;
  const src = (far && far.tiles) || {};
  const keys = Object.keys(src);
  let polys = 0;
  let verts = 0;
  for (const key of keys) {
    for (const b of src[key]) {
      const ring = b.p && b.p[0];
      if (!ring || ring.length < 6) continue;
      polys++;
      verts += ring.length >> 1;
    }
  }
  const tiles = new Int16Array(keys.length * 2);
  const tileStart = new Uint32Array(keys.length + 1);
  const polyStart = new Uint32Array(polys + 1);
  const coords = new Float32Array(verts * 2);
  const era = new Uint8Array(polys);
  let p = 0;
  let v = 0;
  for (let t = 0; t < keys.length; t++) {
    const sep = keys[t].indexOf('_');
    const i = Number(keys[t].slice(0, sep));
    const j = Number(keys[t].slice(sep + 1));
    tiles[2 * t] = i;
    tiles[2 * t + 1] = j;
    tileStart[t] = p;
    const ox = i * T;
    const on = j * T;
    for (const b of src[keys[t]]) {
      const ring = b.p && b.p[0];
      if (!ring || ring.length < 6) continue;
      polyStart[p] = v;
      era[p] = ERA[b.era] || 0;
      for (let k = 0; k < ring.length; k += 2) {
        coords[2 * v] = ox + ring[k] / 100;
        coords[2 * v + 1] = -(on + ring[k + 1] / 100);
        v++;
      }
      p++;
    }
  }
  tileStart[keys.length] = p;
  polyStart[p] = v;
  return { tiles, tileStart, polyStart, coords, era };
}
