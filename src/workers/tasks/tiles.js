/**
 * Worker tasks of the tile system (`ctx.workers.call('tiles.<export>', args)`).
 *
 * - `setup` (broadcast once): city constants every other task needs;
 * - `loadChunk`: fetch and decode a chunk file and hand back every tile as its own JSON byte buffer;
 * - `relief`: fetch and decode the heights of a city with hills;
 * - `groundSetup` (broadcast once): the city rules of the ground (parade streets, plazas);
 * - `buildings`, `ground`: mesh builders for one tile. They take the tile as JSON bytes (as `loadChunk`
 *   returned them) so the main thread never has to parse or copy a JSON tree.
 */
import { decodeVwz } from '../../core/vwz.js';
import { buildBuildings } from '../../world/geom/buildings.js';
import { buildTerrain } from '../../world/geom/terrain.js';
import { stripTile } from '../../world/landmark/replace.js'; // landmarks: drop what the hand-built models replace
import { carveTile } from '../../world/landmark/basin.js'; // and open the water their stairs go down to
import { decodeRelief, reliefTable, tilePosts } from '../../world/relief/field.js';

const city = { style: {}, tileSize: 250, curbHeight: 0.15, waterLevel: -2.6 };
let groundSpecial = null;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * @param {{style?: Object, tileSize?: number, curbHeight?: number, waterLevel?: number}} args
 */
export function setup(args) {
  if (!args) return true;
  if (args.style) city.style = args.style;
  if (args.tileSize > 0) city.tileSize = args.tileSize;
  if (Number.isFinite(args.curbHeight)) city.curbHeight = args.curbHeight;
  if (Number.isFinite(args.waterLevel)) city.waterLevel = args.waterLevel;
  return true;
}

/**
 * City rules of the ground for the `ground` task.
 * @param {{special: import('../../world/geom/terrain.js').GroundSpecial|null}} args
 */
export function groundSetup(args) {
  groundSpecial = (args && args.special) || null;
  return true;
}

/**
 * Fetch a chunk file (`.vwz`: gzip, or plain JSON when the host decompressed it) and split it into tiles.
 * @param {{url: string, relief?: import('../../world/relief/field.js').ReliefPatch|null}} args absolute URL; `relief`: the ground under
 *   the chunk in a city with hills, every tile gets its part as `tile.h` (read it with `fieldOf`)
 * @returns {Promise<{keys: string[], tiles: Uint8Array[], bytes: number, ms: number}>} `tiles[k]` is the UTF-8
 *   JSON of the tile with key `keys[k]` (`"<i>_<j>"`); `ms` is the time the worker spent
 */
export async function loadChunk(args) {
  const t0 = performance.now();
  const res = await fetch(args.url);
  if (!res.ok) throw new Error(`chunk ${args.url}: HTTP ${res.status}`);
  const chunk = await decodeVwz(await res.arrayBuffer());
  const keys = [];
  const tiles = [];
  let bytes = 0;
  const src = (chunk && chunk.tiles) || {};
  for (const key in src) {
    const tile = carveTile(stripTile(src[key], key), key);
    if (args.relief) {
      const [i, j] = key.split('_').map(Number);
      tile.h = tilePosts(args.relief, i * city.tileSize, j * city.tileSize, city.tileSize);
    }
    const b = encoder.encode(JSON.stringify(tile));
    keys.push(key);
    tiles.push(b);
    bytes += b.byteLength;
  }
  return { keys, tiles, bytes, ms: performance.now() - t0 };
}

/**
 * The heights of a city (`relief.vwz`, docs/data-format.md) and the table the culling reads.
 * @param {{url: string}} args absolute URL
 * @returns {Promise<{grid: {e0: number, n0: number, w: number, h: number, data: Uint16Array}, table: Object, ms: number}>}
 */
export async function relief(args) {
  const t0 = performance.now();
  const res = await fetch(args.url);
  if (!res.ok) throw new Error(`${args.url}: HTTP ${res.status}`);
  const grid = decodeRelief(await decodeVwz(await res.arrayBuffer()));
  return { grid, table: reliefTable(grid), ms: performance.now() - t0 };
}

function parseTile(args) {
  if (args.tile) return args.tile;
  if (!args.bytes) return {};
  return JSON.parse(decoder.decode(args.bytes));
}

/**
 * Building mesh of a tile (see src/world/geom/buildings.js; the vertex layout is in src/world/facade/writer.js).
 * With `relief` (quarter 0..3 of the tile) the result is the relief of the walls of that quarter instead:
 * `{ shell, detail, stats }`.
 * @param {{bytes?: Uint8Array, tile?: Object, lod: 'near'|'mid', relief?: number}} args
 */
export function buildings(args) {
  const t0 = performance.now();
  const tile = parseTile(args);
  const out = buildBuildings(tile, { lod: args.lod, relief: args.relief, style: city.style, tileSize: city.tileSize });
  out.stats.ms = performance.now() - t0;
  return out;
}

/**
 * Ground meshes and ground lookup data of a tile (see src/world/geom/terrain.js).
 * @param {{bytes?: Uint8Array, tile?: Object, lod: 'near'|'mid', i: number, j: number}} args
 */
export function ground(args) {
  const t0 = performance.now();
  const tile = parseTile(args);
  const out = buildTerrain(tile, {
    lod: args.lod,
    i: args.i,
    j: args.j,
    tileSize: city.tileSize,
    curbHeight: city.curbHeight,
    waterLevel: city.waterLevel,
    special: groundSpecial,
  });
  out.stats.ms = performance.now() - t0;
  return out;
}
