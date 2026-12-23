/**
 * Lawn that is gravel in life. The map draws the paths of a formal garden as ribbons and leaves lawn between them
 * and the clipped hedges, where the screenings run from wall to wall. The city names the zones
 * (`GroundSpecial.gravel`, planar metres); inside them the green areas of a tile become a gravelled `footway`, so
 * that the ground, its worn edges, the sound of the steps, the tufts of grass and the fallen leaves all agree.
 * DOM-free: the ground of the tiles (geom/terrain.js) and the lawns (vegetation/classify.js) call it in workers.
 */
import { difference, intersection } from '../roads/clipping.js';

/** Kinds of area that turn into gravel. */
const GREEN = new Set(['park', 'garden', 'grass']);
/** And, in a zone with `wood`, the planted ground behind the hedges too. */
const WOOD = new Set([...GREEN, 'forest']);

/**
 * @param {Object[]} areas the areas of a tile (`{k, s, p}`, `p` in tile centimetres)
 * @param {(number[][]|{rings: number[][], wood: boolean})[]} zones polygons of flat rings in planar metres, outline
 *   first; `wood`: mapped forest turns into gravel there as well
 * @param {{i: number, j: number, tileSize?: number}} o
 * @returns {Object[]} the same array when no zone reaches the tile, else a new one; `was`: what the map says it is
 */
export function gravelAreas(areas, zones, o) {
  if (!zones || !zones.length || !areas || !areas.length) return areas;
  const T = o.tileSize || 250;
  const S = T * 100;
  const here = [], wood = [];
  for (const q of zones) {
    const z = q.rings || q;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const poly = z.map((ring) => {
      const r = [];
      for (let k = 0; k + 1 < ring.length; k += 2) r.push(Math.round((ring[k] - o.i * T) * 100), Math.round((ring[k + 1] - o.j * T) * 100));
      return r;
    });
    for (let k = 0; k + 1 < poly[0].length; k += 2) {
      minX = Math.min(minX, poly[0][k]);
      maxX = Math.max(maxX, poly[0][k]);
      minY = Math.min(minY, poly[0][k + 1]);
      maxY = Math.max(maxY, poly[0][k + 1]);
    }
    if (maxX < 0 || minX > S || maxY < 0 || minY > S) continue;
    const o1 = orient(poly);
    here.push(o1);
    if (q.wood) wood.push(o1);
  }
  if (!here.length) return areas;
  const out = [];
  for (const a of areas) {
    if (!a || !WOOD.has(a.k) || !Array.isArray(a.p) || !a.p.length || a.p[0].length < 6) {
      out.push(a);
      continue;
    }
    const cut = GREEN.has(a.k) ? here : wood;
    const laid = cut.length ? intersection([a.p], cut, 400) : cut;
    if (!laid.length) {
      out.push(a);
      continue;
    }
    for (const p of laid) out.push({ k: 'footway', s: 'gravel', was: a.k, p });
    for (const p of difference([a.p], cut, 400)) out.push({ ...a, p });
  }
  return out;
}

/** Outline one way round, holes the other (clipping.js fills by the non-zero rule). */
function orient(poly) {
  return poly.map((r, k) => {
    let s = 0;
    for (let i = 0, l = r.length - 2; i < r.length; l = i, i += 2) s += r[l] * r[i + 1] - r[i] * r[l + 1];
    if (k === 0 ? s >= 0 : s < 0) return r;
    const q = [];
    for (let i = r.length - 2; i >= 0; i -= 2) q.push(r[i], r[i + 1]);
    return q;
  });
}
