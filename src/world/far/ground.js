/**
 * The far ground over the data (pure: runs in the far worker and in the unit tests).
 *
 * - `remapOverview`: overview.png is drawn in daylight map colours (tools/vw/overview.py); the tile ground is
 *   much darker (src/world/palette.js: the pavement is `#5d5e5f`). Every colour of the picture is mapped to the
 *   colour its surface has in the tiles, so the far ground continues the near one without a step in tone. The
 *   picture is a palette PNG, so this is a lookup table of a few hundred colours; the antialiased mixes of two
 *   surfaces land between their targets. Water keeps alpha 0 (the water plane draws it).
 * - `lampMap`: how much street lighting a place gets (roadway 1, squares and pavements less, greens almost
 *   none), at half resolution, for the glow of the streets at night.
 * - `buildGroundMesh`: one quad per tile over the overview rectangle at `GROUND_Y`, the shore skirts (vertical
 *   granite walls on the iso-line of the picture's alpha, see contour.js) and a skirt round the edge of the data.
 *   The material (src/world/far/material.js) cuts away water and the tiles the tile system shows.
 *
 * Coordinates: world metres (x = e, z = -n), mesh at the origin.
 */
import { MeshBuf } from '../geom/meshbuf.js';
import { ROAD_COLORS, PAVING_COLORS, AREA_COLORS, LAND_COLOR, WATER_COLOR, DECK_COLOR, DECK_SIDE_COLOR, hexToRgb } from '../palette.js';
import { isoLines, simplifyIso } from './contour.js';

/** Height of the far ground: between the roadway (0) and the pavements (0.15) of the tiles. */
export const GROUND_Y = 0.08;
/** Lower edge of the shore skirts: under the water level (-2.6) and its waves. */
export const SKIRT_BOTTOM = -3.6;
/** Lower edge of the skirt round the data. */
export const EDGE_BOTTOM = -8;

/** Ground kinds (`aFarGround`). */
export const GROUND_TOP = 0;
export const GROUND_SKIRT = 1;
export const GROUND_EDGE = 2;

/** Vertex layout of the far ground. */
export const GROUND_LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  aFarGround: [Uint8Array, 1],
};
export const GROUND_ITEM_SIZES = { aFarGround: 1 };

const hex = (h) => hexToRgb(h);

/**
 * Colour of a surface in overview.png (tools/vw/overview.py, sRGB) -> its colour in the tiles (palette.js) and
 * the street lighting it gets (0..1, estimates).
 * @type {[number[], number[], number][]}
 */
export const OVERVIEW_PAIRS = [
  [[171, 167, 158], hex(LAND_COLOR), 0.35], // land: pavements, yards
  [[72, 92, 104], hex(WATER_COLOR), 0], // what water pixels carry for filtering
  [[104, 105, 109], hex(ROAD_COLORS.asphalt), 1],
  [[124, 114, 106], hex(ROAD_COLORS.sett), 1],
  [[150, 145, 137], hex(ROAD_COLORS.paving_stones), 0.9],
  [[140, 139, 136], hex(ROAD_COLORS.concrete), 0.8],
  [[166, 154, 133], hex(ROAD_COLORS.gravel), 0.3],
  [[150, 135, 110], hex(ROAD_COLORS.ground), 0.2],
  [[150, 119, 86], hex(ROAD_COLORS.wood), 0.5],
  [[120, 127, 134], hex(ROAD_COLORS.metal), 0.5],
  [[128, 153, 96], hex(AREA_COLORS.grass), 0.05],
  [[119, 147, 92], hex(AREA_COLORS.park), 0.08],
  [[113, 146, 90], hex(AREA_COLORS.garden), 0.05],
  [[88, 121, 74], hex(AREA_COLORS.forest), 0.02],
  [[112, 137, 86], hex(AREA_COLORS.scrub), 0.02],
  [[106, 134, 88], hex(AREA_COLORS.cemetery), 0.02],
  [[158, 150, 110], hex(AREA_COLORS.flowerbed), 0.2],
  [[201, 187, 148], hex(AREA_COLORS.sand), 0.1],
  [[112, 150, 100], hex(AREA_COLORS.pitch), 0.3],
  [[186, 162, 124], hex(AREA_COLORS.playground), 0.3],
  [[124, 124, 128], hex(AREA_COLORS.parking), 0.6],
  [[163, 156, 145], hex(AREA_COLORS.pedestrian), 0.8],
  [[184, 178, 167], hex(AREA_COLORS.footway), 0.6],
  [[160, 151, 141], hex(AREA_COLORS.steps), 0.5],
  [[150, 146, 142], hex(AREA_COLORS.platform), 0.6],
  [[151, 141, 127], hex(AREA_COLORS.pier), 0.4],
  [[130, 122, 114], hex(AREA_COLORS.railway), 0.2],
  [[170, 157, 132], hex(AREA_COLORS.construction), 0.15],
  [[160, 157, 152], hex(AREA_COLORS.industrial), 0.3],
  [[112, 112, 115], hex(DECK_COLOR), 1], // road bridge decks
  [[156, 147, 134], hex(DECK_SIDE_COLOR), 0.8], // footbridges
  [[116, 107, 99], hex(PAVING_COLORS.ballast), 0.3], // railway bridges
  [[150, 146, 140], hex(DECK_SIDE_COLOR), 0.6], // deck edges
  [[62, 57, 54], [58, 54, 50], 0.2], // rails on their sleepers
  [[84, 84, 88], hex(ROAD_COLORS.asphalt), 1], // tram tracks in the street
  [[86, 120, 70], [60, 84, 44], 0.05], // tree crowns, broadleaf
  [[66, 100, 66], [48, 70, 46], 0.03], // tree crowns, conifers
];

/**
 * A mapping function of overview colours, memoised per colour.
 * @param {[number[], number[], number][]} [pairs]
 * @returns {(r: number, g: number, b: number) => [number, number, number, number]} sRGB bytes and lamp 0..1
 */
export function overviewMapper(pairs = OVERVIEW_PAIRS) {
  const cache = new Map();
  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let out = cache.get(key);
    if (out) return out;
    // inverse distance weights, sharp: an exact palette colour maps to its target, a mix of two between them
    let wr = 0;
    let wg = 0;
    let wb = 0;
    let wl = 0;
    let ws = 0;
    for (const [src, dst, lamp] of pairs) {
      const d2 = (src[0] - r) ** 2 + (src[1] - g) ** 2 + (src[2] - b) ** 2;
      const w = 1 / ((d2 + 1) * (d2 + 1));
      wr += w * dst[0];
      wg += w * dst[1];
      wb += w * dst[2];
      wl += w * lamp;
      ws += w;
    }
    out = [Math.round(wr / ws), Math.round(wg / ws), Math.round(wb / ws), wl / ws];
    cache.set(key, out);
    return out;
  };
}

/**
 * Remap the colours of an overview picture in place (alpha untouched) and make its lamp map.
 * @param {Uint8Array|Uint8ClampedArray} rgba `w * h * 4`
 * @param {number} w
 * @param {number} h
 * @returns {{lamp: Uint8Array, lampWidth: number, lampHeight: number}} lamp map at half resolution
 */
export function remapOverview(rgba, w, h) {
  const map = overviewMapper();
  const lw = Math.ceil(w / 2);
  const lh = Math.ceil(h / 2);
  const acc = new Float32Array(lw * lh);
  const cnt = new Uint8Array(lw * lh);
  for (let y = 0; y < h; y++) {
    const lrow = (y >> 1) * lw;
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const m = map(rgba[o], rgba[o + 1], rgba[o + 2]);
      rgba[o] = m[0];
      rgba[o + 1] = m[1];
      rgba[o + 2] = m[2];
      const k = lrow + (x >> 1);
      acc[k] += rgba[o + 3] >= 128 ? m[3] : 0;
      cnt[k]++;
    }
  }
  const lamp = new Uint8Array(lw * lh);
  for (let k = 0; k < lamp.length; k++) lamp[k] = cnt[k] ? Math.round((acc[k] / cnt[k]) * 255) : 0;
  return { lamp, lampWidth: lw, lampHeight: lh };
}

/**
 * The two textures of the far ground: the colours at half resolution with the lamp map in their alpha, and the water
 * cut (1 land, 0 water) at full resolution. Together less than half of the memory of the whole picture with mipmaps;
 * the shore keeps its sharp edge and takes the colour of the land alone.
 * @param {Uint8Array} rgba `w * h * 4`, remapped @param {number} w @param {number} h
 * @param {{lamp: Uint8Array, lampWidth: number, lampHeight: number}} lamps of `remapOverview`
 * @returns {{color: Uint8Array, cut: Uint8Array}}
 */
export function packOverview(rgba, w, h, lamps) {
  const lw = lamps.lampWidth;
  const color = new Uint8Array(lw * lamps.lampHeight * 4);
  const cut = new Uint8Array(w * h);
  for (let i = 0; i < cut.length; i++) cut[i] = rgba[i * 4 + 3];
  for (let y = 0; y < lamps.lampHeight; y++) {
    for (let x = 0; x < lw; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let k = 0; k < 4; k++) {
        const o = (Math.min(h - 1, y * 2 + (k >> 1)) * w + Math.min(w - 1, x * 2 + (k & 1))) * 4;
        const m = rgba[o + 3] >= 128 ? 1 : 0.001;
        r += rgba[o] * m;
        g += rgba[o + 1] * m;
        b += rgba[o + 2] * m;
        n += m;
      }
      const q = y * lw + x;
      color[q * 4] = Math.round(r / n);
      color[q * 4 + 1] = Math.round(g / n);
      color[q * 4 + 2] = Math.round(b / n);
      color[q * 4 + 3] = lamps.lamp[q];
    }
  }
  return { color, cut };
}

/** Average linear-free (sRGB byte) colour of the land of a picture, for the land beyond the data. */
export function averageLand(rgba, w, h, step = 7) {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const o = (y * w + x) * 4;
      if (rgba[o + 3] < 128) continue;
      r += rgba[o];
      g += rgba[o + 1];
      b += rgba[o + 2];
      n++;
    }
  }
  return n ? [r / n, g / n, b / n] : [69, 71, 74];
}

/**
 * @typedef {Object} GroundOptions
 * @property {{minE: number, minN: number, maxE: number, maxN: number}} rect the overview rectangle
 * @property {Uint8Array|Uint8ClampedArray|null} alpha alpha of the picture, one byte per pixel (or null)
 * @property {number} width pixels
 * @property {number} height pixels
 * @property {number} tileSize metres
 * @property {number} [tolerance] simplification of the shore skirts, metres (default 2)
 */

/**
 * The far ground mesh.
 * @param {GroundOptions} o
 * @returns {{mesh: import('../geom/meshbuf.js').MeshData, skirts: number, shoreLines: number}}
 */
export function buildGroundMesh(o) {
  const { rect, tileSize: T } = o;
  const mb = new MeshBuf(GROUND_LAYOUT, 8192);
  const put = (x, y, z, nx, ny, nz, kind) => {
    const v = mb.vertex();
    const a = mb.a;
    a.position[v * 3] = x;
    a.position[v * 3 + 1] = y;
    a.position[v * 3 + 2] = z;
    a.normal[v * 3] = nx;
    a.normal[v * 3 + 1] = ny;
    a.normal[v * 3 + 2] = nz;
    a.aFarGround[v] = kind;
    return v;
  };
  // ---- the top: one quad per tile (clipped to the rectangle), counter-clockwise seen from above
  const i0 = Math.floor(rect.minE / T);
  const i1 = Math.ceil(rect.maxE / T) - 1;
  const j0 = Math.floor(rect.minN / T);
  const j1 = Math.ceil(rect.maxN / T) - 1;
  for (let j = j0; j <= j1; j++) {
    const n0 = Math.max(rect.minN, j * T);
    const n1 = Math.min(rect.maxN, (j + 1) * T);
    for (let i = i0; i <= i1; i++) {
      const e0 = Math.max(rect.minE, i * T);
      const e1 = Math.min(rect.maxE, (i + 1) * T);
      const a = put(e0, GROUND_Y, -n0, 0, 127, 0, GROUND_TOP);
      const b = put(e1, GROUND_Y, -n0, 0, 127, 0, GROUND_TOP);
      const c = put(e1, GROUND_Y, -n1, 0, 127, 0, GROUND_TOP);
      const d = put(e0, GROUND_Y, -n1, 0, 127, 0, GROUND_TOP);
      mb.tri(a, b, c);
      mb.tri(a, c, d);
    }
  }
  // ---- the skirt round the data, facing out (the material cuts it where the picture is water)
  const corners = [
    [rect.minE, rect.minN],
    [rect.maxE, rect.minN],
    [rect.maxE, rect.maxN],
    [rect.minE, rect.maxN],
  ];
  for (let k = 0; k < 4; k++) {
    // the rectangle counter-clockwise in plan: the outside is on the right
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 4];
    const L = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / L;
    const ny = -(bx - ax) / L;
    wall(put, mb, ax, ay, bx, by, nx, ny, GROUND_Y, EDGE_BOTTOM, GROUND_EDGE);
  }
  // ---- shore skirts on the iso-line of the alpha
  let skirts = 0;
  let shoreLines = 0;
  if (o.alpha && o.width > 1 && o.height > 1) {
    const W = o.width;
    const H = o.height;
    const px = (rect.maxE - rect.minE) / W;
    const tol = (o.tolerance === undefined ? 2 : o.tolerance) / px;
    const lines = isoLines(o.alpha, W, H, 127.5);
    const sample = (x, y) => bilinear(o.alpha, W, H, x, y);
    for (const line of lines) {
      const s = simplifyIso(line, tol);
      const p = s.pts;
      const n = p.length >> 1;
      if (n < 2) continue;
      shoreLines++;
      const segs = s.closed ? n : n - 1;
      for (let k = 0; k < segs; k++) {
        const k1 = (k + 1) % n;
        const x0 = p[2 * k];
        const y0 = p[2 * k + 1];
        const x1 = p[2 * k1];
        const y1 = p[2 * k1 + 1];
        const L = Math.hypot(x1 - x0, y1 - y0);
        if (L < 1e-6) continue;
        // which side is water: sample the picture a little to each side of the middle
        const mx = (x0 + x1) / 2;
        const my = (y0 + y1) / 2;
        const tx = (y1 - y0) / L;
        const ty = -(x1 - x0) / L;
        const off = Math.min(1.5, Math.max(0.6, L / 3));
        const aPlus = sample(mx + tx * off, my + ty * off);
        const aMinus = sample(mx - tx * off, my - ty * off);
        // to plan metres (texel centres)
        const ax = rect.minE + (x0 + 0.5) * px;
        const ay = rect.maxN - (y0 + 0.5) * px;
        const bx = rect.minE + (x1 + 0.5) * px;
        const by = rect.maxN - (y1 + 0.5) * px;
        // plan direction of (tx, ty) in texels is (tx, -ty) in metres
        let nx = tx;
        let ny = -ty;
        if (aPlus > aMinus) {
          nx = -nx;
          ny = -ny;
        } else if (aPlus === aMinus) {
          wall(put, mb, ax, ay, bx, by, -nx, -ny, GROUND_Y, SKIRT_BOTTOM, GROUND_SKIRT);
          skirts++;
        }
        wall(put, mb, ax, ay, bx, by, nx, ny, GROUND_Y, SKIRT_BOTTOM, GROUND_SKIRT);
        skirts++;
      }
    }
  }
  return { mesh: mb.finish(), skirts, shoreLines };
}

/**
 * A vertical quad on the plan segment a -> b, facing the plan direction (nx, ny), counter-clockwise seen from
 * that side.
 */
function wall(put, mb, ax, ay, bx, by, nx, ny, top, bottom, kind) {
  const qx = Math.round(nx * 127);
  const qz = Math.round(-ny * 127);
  // with the face towards +n (plan right of a -> b when (nx, ny) is the right normal) the order a, b is
  // counter-clockwise seen from outside when (b - a) x up points along n; fix the order from the sign
  const cross = (bx - ax) * ny - (by - ay) * nx; // < 0: n on the right of a -> b
  const [px0, py0, px1, py1] = cross < 0 ? [ax, ay, bx, by] : [bx, by, ax, ay];
  const v0 = put(px0, bottom, -py0, qx, 0, qz, kind);
  const v1 = put(px1, bottom, -py1, qx, 0, qz, kind);
  const v2 = put(px1, top, -py1, qx, 0, qz, kind);
  const v3 = put(px0, top, -py0, qx, 0, qz, kind);
  mb.tri(v0, v1, v2);
  mb.tri(v0, v2, v3);
}

/** Bilinear sample of a one-byte raster at texel coordinates (texel centres at integers). */
export function bilinear(values, w, h, x, y) {
  const xc = Math.min(w - 1, Math.max(0, x));
  const yc = Math.min(h - 1, Math.max(0, y));
  const x0 = Math.min(w - 2, Math.floor(xc));
  const y0 = Math.min(h - 2, Math.floor(yc));
  const fx = xc - x0;
  const fy = yc - y0;
  const v00 = values[y0 * w + x0];
  const v10 = values[y0 * w + x0 + 1];
  const v01 = values[(y0 + 1) * w + x0];
  const v11 = values[(y0 + 1) * w + x0 + 1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}
