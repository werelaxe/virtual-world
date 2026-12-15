/**
 * Worker tasks of the water, embankment and bridge systems (`ctx.workers.call('waterfront.<export>', args)`).
 *
 * - `field`: the shore field of the whole city from the overview image (src/world/water/field.js);
 * - `embankments`: granite walls, parapets, railings, descents of one tile (src/world/embankments/build.js);
 * - `bridges`: decks, railings, arches, piers of the bridges of one tile (src/world/bridges/build.js).
 */
import { shoreField } from '../../world/water/field.js';
import { buildEmbankments } from '../../world/embankments/build.js';
import { buildKit } from '../../world/embankments/patterns.js';
import { buildBridges } from '../../world/bridges/build.js';

const decoder = new TextDecoder();

function parseTile(args) {
  if (args.tile) return args.tile;
  if (!args.bytes) return {};
  return JSON.parse(decoder.decode(args.bytes));
}

/**
 * Decode the overview image and compute the shore field from its alpha channel.
 * @param {{url: string}} args absolute URL of `overview.png`
 * @returns {Promise<{data: Uint8Array, width: number, height: number, water: number, ms: number}>}
 *   `data`: two bytes per pixel, row 0 is the north edge; `water`: number of water pixels
 */
export async function field(args) {
  const t0 = performance.now();
  const res = await fetch(args.url);
  if (!res.ok) throw new Error(`overview ${args.url}: HTTP ${res.status}`);
  const blob = await res.blob();
  const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const width = bmp.width;
  const height = bmp.height;
  const alpha = new Uint8Array(width * height);
  const band = 256;
  const canvas = new OffscreenCanvas(width, band);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  let water = 0;
  for (let y = 0; y < height; y += band) {
    const h = Math.min(band, height - y);
    g.clearRect(0, 0, width, band);
    g.drawImage(bmp, 0, y, width, h, 0, 0, width, h);
    const px = g.getImageData(0, 0, width, h).data;
    const row = y * width;
    for (let i = 0, n = width * h; i < n; i++) {
      const a = px[i * 4 + 3];
      alpha[row + i] = a;
      if (a < 128) water++;
    }
  }
  if (typeof bmp.close === 'function') bmp.close();
  const data = shoreField(alpha, width, height);
  return { data, width, height, water, ms: performance.now() - t0 };
}

/**
 * Embankment geometry of one tile.
 * @param {{bytes?: Uint8Array, tile?: Object, lod: 'near'|'mid', i: number, j: number, tileSize: number,
 *   curbHeight: number, waterLevel: number, rules?: Object}} args
 */
export function embankments(args) {
  const t0 = performance.now();
  const out = buildEmbankments(parseTile(args), args);
  out.stats.ms = performance.now() - t0;
  return out;
}

/**
 * Bridge geometry of one tile.
 * @param {{bytes?: Uint8Array, tile?: Object, lod: 'near'|'mid', i: number, j: number, tileSize: number,
 *   curbHeight: number, waterLevel: number}} args
 */
export function bridges(args) {
  const t0 = performance.now();
  const out = buildBridges(parseTile(args), args);
  out.stats.ms = performance.now() - t0;
  return out;
}

/**
 * Geometry of the railing patterns and pedestals (src/world/embankments/patterns.js), built once.
 * @returns {{rails: Object, posts: Object}}
 */
export function kit() {
  return buildKit();
}
