/**
 * Worker tasks of the far level (`ctx.workers.call('far.<export>', args)`), see src/world/far.js.
 *
 * - `group`: the far mesh of one group of tiles (src/world/far/build.js). The far file and a coarse map of what
 *   lies on the ground (roadway, water, other: from the overview picture) are read once per worker and kept.
 * - `ground`: the far ground over the data (src/world/far/ground.js): the overview remapped to the colours of
 *   the tile ground, its lamp map and the ground mesh with its shore skirts.
 * - `outer`: the map of the world beyond the data (src/world/far/outer.js) as a texture, the land mesh and the
 *   towers beyond the data.
 */
import { fetchVwz } from '../../core/vwz.js';
import { buildFarGroup } from '../../world/far/build.js';
import { outerMap, edgeRuns } from '../../world/far/outer.js';
import { remapOverview, packOverview, buildGroundMesh, averageLand } from '../../world/far/ground.js';
import { fieldOfPatch } from '../../world/relief/field.js';

/** url -> promise of the decoded far file */
const farFiles = new Map();
/** url -> promise of the ground class map */
const groundMaps = new Map();

function farFile(url) {
  let p = farFiles.get(url);
  if (!p) {
    p = fetchVwz(url);
    farFiles.set(url, p);
    p.catch(() => farFiles.delete(url));
  }
  return p;
}

/** Roadway: a grey that is darker than the pavements and yards (docs/data-format.md, overview.png). */
function classOf(r, g, b, a) {
  if (a < 128) return 2;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  if (mx < 128 && mx - mn < 14) return 1;
  return 0;
}

/** Decode a PNG into RGBA bytes without colour management, in bands (bounded canvas memory). */
async function decodePicture(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`overview ${url}: HTTP ${res.status}`);
  const bmp = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const W = bmp.width;
  const H = bmp.height;
  const data = new Uint8Array(W * H * 4);
  const band = 256;
  const canvas = new OffscreenCanvas(W, band);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < H; y += band) {
    const bh = Math.min(band, H - y);
    g.clearRect(0, 0, W, band);
    g.drawImage(bmp, 0, y, W, bh, 0, 0, W, bh);
    data.set(g.getImageData(0, 0, W, bh).data, y * W * 4);
  }
  if (typeof bmp.close === 'function') bmp.close();
  return { data, width: W, height: H };
}

/**
 * The overview at half resolution as one byte per pixel: 1 roadway, 2 water, 0 anything else; a coarse pixel
 * is roadway or water when any of its four pixels is.
 */
async function groundMap(url, ov) {
  let p = groundMaps.get(url);
  if (p) return p;
  p = (async () => {
    const pic = await decodePicture(url);
    const W = pic.width;
    const H = pic.height;
    const px = pic.data;
    const w = Math.ceil(W / 2);
    const h = Math.ceil(H / 2);
    const data = new Uint8Array(w * h);
    for (let y = 0; y < H; y++) {
      const row = (y >> 1) * w;
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        const c = classOf(px[o], px[o + 1], px[o + 2], px[o + 3]);
        if (c) {
          const k = row + (x >> 1);
          if (data[k] === 0 || c === 2) data[k] = c;
        }
      }
    }
    const pixel = ((ov.maxE - ov.minE) / W) * 2;
    return (e, n) => {
      const x = Math.floor((e - ov.minE) / pixel);
      const y = Math.floor((ov.maxN - n) / pixel);
      if (x < 0 || y < 0 || x >= w || y >= h) return 0;
      return data[y * w + x];
    };
  })();
  groundMaps.set(url, p);
  p.catch(() => groundMaps.delete(url));
  return p;
}

/**
 * The far mesh of one group of tiles.
 * @param {{url: string, overview?: {url: string, minE: number, minN: number, maxE: number, maxN: number},
 *   i0: number, j0: number, i1: number, j1: number, tileSize: number, style?: Object, replaced?: number[],
 *   detail?: 'fine'|'coarse'}} args
 * @returns {Promise<import('../../world/far/build.js').FarGroupResult>}
 */
export async function group(args) {
  const far = await farFile(args.url);
  let ground = null;
  if (args.overview && args.overview.url) {
    try {
      ground = await groundMap(args.overview.url, args.overview);
    } catch {
      ground = null; // without it outer rings are street fronts and holes courtyards
    }
  }
  const T = args.tileSize;
  const tiles = [];
  const src = (far && far.tiles) || {};
  for (let i = args.i0; i <= args.i1; i++) {
    for (let j = args.j0; j <= args.j1; j++) {
      const list = src[`${i}_${j}`];
      if (list && list.length) tiles.push({ i, j, list });
    }
  }
  return buildFarGroup({
    tiles,
    tileSize: T,
    originE: args.i0 * T,
    originN: args.j0 * T,
    style: args.style || {},
    replaced: args.replaced || [],
    detail: args.detail || 'fine',
    ground,
  });
}

/**
 * The far ground over the data.
 * @param {{url: string, rect: {minE: number, minN: number, maxE: number, maxN: number}, tileSize: number,
 *   tolerance?: number, relief?: import('../../world/relief/field.js').ReliefPatch|null}} args `relief`: the hills under `rect`
 * @returns {Promise<{color: Uint8Array, cut: Uint8Array, width: number, height: number, lampWidth: number,
 *   lampHeight: number, mesh: Object, skirts: number, avgLand: number[]}>}
 */
export async function ground(args) {
  const pic = await decodePicture(args.url);
  const W = pic.width;
  const H = pic.height;
  const alpha = new Uint8Array(W * H);
  for (let k = 0; k < alpha.length; k++) alpha[k] = pic.data[k * 4 + 3];
  const lamp = remapOverview(pic.data, W, H);
  const g = buildGroundMesh({ rect: args.rect, alpha, width: W, height: H, tileSize: args.tileSize, tolerance: args.tolerance, relief: fieldOfPatch(args.relief) });
  const packed = packOverview(pic.data, W, H, lamp);
  return {
    color: packed.color,
    cut: packed.cut,
    width: W,
    height: H,
    lampWidth: lamp.lampWidth,
    lampHeight: lamp.lampHeight,
    mesh: g.mesh,
    skirts: g.skirts,
    avgLand: averageLand(pic.data, W, H),
  };
}

/**
 * The world beyond the data: the map as an RGBA texture, the land mesh and the towers (src/world/far/outer.js).
 * The channels that leave the data are found on the edge of the overview.
 * @param {{overview?: {url: string, minE: number, minN: number, maxE: number, maxN: number},
 *   rect: {minE: number, minN: number, maxE: number, maxN: number}, size?: number, towers?: number,
 *   base?: number}} args
 */
export async function outer(args) {
  let runs = [];
  if (args.overview && args.overview.url) {
    try {
      runs = edgeRuns(await groundMap(args.overview.url, args.overview), args.rect);
    } catch {
      runs = [];
    }
  }
  return outerMap({ rect: args.rect, size: args.size, towers: args.towers, runs, base: args.base });
}
