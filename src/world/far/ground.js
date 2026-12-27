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
 * In a city with hills (`relief` of the options) the top is a net of posts of the relief lattice, as coarse as the hill
 * allows (`hillTop`), and the skirts go down to the river where it lies there. Heights stay those over the local ground: the
 * shader adds the hill (src/world/relief/shader.js).
 *
 * Coordinates: world metres (x = e, z = -n), mesh at the origin.
 */
import { MeshBuf } from '../geom/meshbuf.js';
import { ROAD_COLORS, PAVING_COLORS, AREA_COLORS, LAND_COLOR, WATER_COLOR, DECK_COLOR, DECK_SIDE_COLOR, hexToRgb } from '../palette.js';
import { isoLines, simplifyIso } from './contour.js';
import { cutPolygon } from '../geom/clip.js';
import { crossings, STEP } from '../relief/field.js';

/** Height of the far ground: between the roadway (0) and the pavements (0.15) of the tiles. */
export const GROUND_Y = 0.08;
/** Lower edge of the shore skirts: under the water level (-2.6) and its waves. */
export const SKIRT_BOTTOM = -3.6;
/** Lower edge of the skirt round the data. */
export const EDGE_BOTTOM = -8;

/**
 * On hills: how far the far ground may lie off the ground of the tiles, metres. Inside a tile; in a tile with a shore, whose
 * skirts stand on the true ground; along the borders, where a tile of the tile system may lie beside it.
 */
export const HILL_TOLERANCE = Object.freeze({ inside: 2, shore: 0.7, border: 0.5 });
/** On hills the shore skirts end this far under the water, metres (SKIRT_BOTTOM is one metre under it too). */
const SKIRT_UNDER = 1;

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
 * @property {import('../relief/field.js').Field|null} [relief] the hills under the rectangle in world metres (null: flat)
 */

/**
 * The far ground mesh.
 * @param {GroundOptions} o
 * @returns {{mesh: import('../geom/meshbuf.js').MeshData, skirts: number, shoreLines: number}}
 */
export function buildGroundMesh(o) {
  const { rect, tileSize: T } = o;
  const hill = o.relief || null;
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
  if (hill) hillTop(put, mb, o);
  const i0 = Math.floor(rect.minE / T);
  const i1 = Math.ceil(rect.maxE / T) - 1;
  const j0 = Math.floor(rect.minN / T);
  const j1 = Math.ceil(rect.maxN / T) - 1;
  for (let j = hill ? j1 + 1 : j0; j <= j1; j++) {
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
  for (let k = hill ? 4 : 0; k < 4; k++) {
    // the rectangle counter-clockwise in plan: the outside is on the right
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 4];
    const L = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / L;
    const ny = -(bx - ax) / L;
    wall(put, mb, ax, ay, bx, by, nx, ny, GROUND_Y, EDGE_BOTTOM, GROUND_EDGE);
  }
  // ---- shore skirts on the iso-line of the alpha
  const shoreWall = (ax, ay, bx, by, nx, ny) => {
    if (!hill) {
      wall(put, mb, ax, ay, bx, by, nx, ny, GROUND_Y, SKIRT_BOTTOM, GROUND_SKIRT);
      return;
    }
    // along the lattice of the relief, down to where the river lies
    const ts = crossings(ax, -ay, bx, -by, hill);
    ts.push(1);
    let px = ax;
    let py = ay;
    for (const t of ts) {
      const qx = ax + (bx - ax) * t;
      const qy = ay + (by - ay) * t;
      wall(put, mb, px, py, qx, qy, nx, ny, GROUND_Y, hill.waterY(px, -py) - SKIRT_UNDER, GROUND_SKIRT, hill.waterY(qx, -qy) - SKIRT_UNDER);
      px = qx;
      py = qy;
    }
  };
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
          shoreWall(ax, ay, bx, by, -nx, -ny);
          skirts++;
        }
        shoreWall(ax, ay, bx, by, nx, ny);
        skirts++;
      }
    }
  }
  return { mesh: mb.finish(), skirts, shoreLines };
}

/** Which of the posts 0..m of a tile border the far ground needs to stay within `tol` of it: bits (the ends always). */
function borderPosts(h, m, tol) {
  let bits = 1 | (1 << m);
  const split = (a, b) => {
    let worst = tol;
    let at = -1;
    for (let k = a + 1; k < b; k++) {
      const d = Math.abs(h[k] - (h[a] + ((h[b] - h[a]) * (k - a)) / (b - a)));
      if (d > worst) {
        worst = d;
        at = k;
      }
    }
    if (at < 0) return;
    bits |= 1 << at;
    split(a, at);
    split(at, b);
  };
  split(0, m);
  return bits;
}

/** Does the net of every `s`-th post of a tile (`m` + 1 a side, heights `h`, row 0 in the south) stay within `tol` of the hill? */
function netFits(h, m, s, tol) {
  const w = m + 1;
  for (let y = 0; y <= m; y++) {
    const j = Math.min(m - s, y - (y % s));
    const v = (y - j) / s;
    for (let x = 0; x <= m; x++) {
      const i = Math.min(m - s, x - (x % s));
      const u = (x - i) / s;
      const a = h[j * w + i];
      const d = h[(j + s) * w + i + s];
      const b = u >= v ? h[j * w + i + s] : h[(j + s) * w + i];
      const z = u >= v ? a + (b - a) * u + (d - b) * v : a + (b - a) * v + (d - b) * u;
      if (Math.abs(z - h[y * w + x]) > tol) return false;
    }
  }
  return true;
}

/**
 * The top of the far ground on hills, and the skirt round the data. Every tile is a net of 1, 2, 5 or 10 cells a side, the
 * coarsest one that stays within HILL_TOLERANCE of the ground. Two tiles take the same posts of their common border (those of
 * both nets and those the border itself needs), so nothing gapes between them and no skirts are needed. A tile that the
 * rectangle cuts is cut along the whole lattice.
 */
function hillTop(put, mb, o) {
  const { rect, tileSize: T, relief } = o;
  const m = Math.round(T / STEP);
  const w = m + 1;
  const steps = []; // distances of the posts of a net, coarse to fine
  for (let s = m; s >= 1; s--) if (m % s === 0) steps.push(s);
  const all = 2 ** w - 1;
  const every = (s) => {
    let bits = 0;
    for (let k = 0; k <= m; k += s) bits |= 1 << k;
    return bits;
  };
  const i0 = Math.floor(rect.minE / T);
  const i1 = Math.ceil(rect.maxE / T) - 1;
  const j0 = Math.floor(rect.minN / T);
  const j1 = Math.ceil(rect.maxN / T) - 1;
  const cols = i1 - i0 + 1;
  const rows = j1 - j0 + 1;
  const net = new Uint8Array(cols * rows); // distance of the posts, 0 = cut by the rectangle
  const south = new Uint32Array(cols * (rows + 1)); // posts of the southern border of a tile
  const west = new Uint32Array((cols + 1) * rows);
  const h = new Float64Array(w * w);
  const line = new Float64Array(w);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const e = (i0 + i) * T;
      const n = (j0 + j) * T;
      const k = j * cols + i;
      let bits = all;
      if (e >= rect.minE && n >= rect.minN && e + T <= rect.maxE && n + T <= rect.maxN) {
        for (let y = 0; y <= m; y++) for (let x = 0; x <= m; x++) h[y * w + x] = relief.h(e + x * STEP, -(n + y * STEP));
        const tol = hasShore(o, e, n) ? HILL_TOLERANCE.shore : HILL_TOLERANCE.inside;
        net[k] = steps.find((s) => netFits(h, m, s, tol)) || 1;
        bits = every(net[k]);
      }
      const need = (at, along, edge) => {
        for (let q = 0; q <= m; q++) line[q] = net[k] ? h[along * q + at] : 0;
        return bits | (net[k] ? borderPosts(line, m, HILL_TOLERANCE.border) : 0) | edge;
      };
      south[k] = need(0, 1, south[k]);
      south[k + cols] = need(m * w, 1, south[k + cols]);
      west[j * (cols + 1) + i] = need(0, w, west[j * (cols + 1) + i]);
      west[j * (cols + 1) + i + 1] = need(m, w, west[j * (cols + 1) + i + 1]);
    }
  }
  const ids = new Int32Array(w * w);
  const between = [[], []];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const e = (i0 + i) * T;
      const n = (j0 + j) * T;
      const s = net[j * cols + i];
      if (!s) {
        const a = Math.max(rect.minE, e);
        const b = Math.max(rect.minN, n);
        const c = Math.min(rect.maxE, e + T);
        const d = Math.min(rect.maxN, n + T);
        const t = cutPolygon([[a, b, c, b, c, d, a, d]], STEP);
        const v0 = mb.count;
        for (let k = 0; k < t.verts.length; k += 2) put(t.verts[k], GROUND_Y, -t.verts[k + 1], 0, 127, 0, GROUND_TOP);
        for (let k = 0; k < t.tris.length; k += 3) mb.tri(v0 + t.tris[k], v0 + t.tris[k + 1], v0 + t.tris[k + 2]);
        continue;
      }
      ids.fill(-1);
      const at = (x, y) => {
        const k = y * w + x;
        if (ids[k] < 0) ids[k] = put(e + x * STEP, GROUND_Y, -(n + y * STEP), 0, 127, 0, GROUND_TOP);
        return ids[k];
      };
      const S = south[j * cols + i];
      const N = south[(j + 1) * cols + i];
      const W = west[j * (cols + 1) + i];
      const E = west[j * (cols + 1) + i + 1];
      // the triangle p q r with the further posts of its sides p-q and q-r (those on the border of the tile)
      const corner = (p, q, r) => {
        let last = p;
        for (const v of between[0]) {
          mb.tri(last, v, r);
          last = v;
        }
        let from = q;
        for (const v of between[1]) {
          mb.tri(last, from, v);
          from = v;
        }
        mb.tri(last, from, r);
      };
      for (let y = 0; y < m; y += s) {
        for (let x = 0; x < m; x += s) {
          const a = at(x, y);
          const d = at(x + s, y + s);
          between[0].length = between[1].length = 0;
          for (let k = 1; k < s; k++) {
            if (y === 0 && (S >> (x + k)) & 1) between[0].push(at(x + k, 0));
            if (x + s === m && (E >> (y + k)) & 1) between[1].push(at(m, y + k));
          }
          corner(a, at(x + s, y), d);
          between[0].length = between[1].length = 0;
          for (let k = s - 1; k > 0; k--) {
            if (y + s === m && (N >> (x + k)) & 1) between[0].push(at(x + k, m));
            if (x === 0 && (W >> (y + k)) & 1) between[1].push(at(0, y + k));
          }
          corner(d, at(x, y + s), a);
        }
      }
    }
  }
  // the skirt round the data, facing out, over the same posts (where the rectangle runs off the tile borders: over all)
  const onNet = (bits, k) => k === 0 || ((bits >> k) & 1) === 1;
  for (const [horizontal, at, dir] of [[true, rect.minN, -1], [true, rect.maxN, 1], [false, rect.minE, -1], [false, rect.maxE, 1]]) {
    const lo = horizontal ? rect.minE : rect.minN;
    const hi = horizontal ? rect.maxE : rect.maxN;
    const row = Math.round(at / T);
    const aligned = Math.abs(at - row * T) < 1e-6;
    let p = lo;
    for (let q = Math.floor(lo / STEP + 1e-9) + 1; ; q++) {
      const end = q * STEP >= hi - 1e-6;
      const t = Math.floor(q / m);
      if (!end && aligned && !onNet(horizontal ? south[(row - j0) * cols + t - i0] : west[(t - j0) * (cols + 1) + row - i0], q - t * m)) continue;
      const r = end ? hi : q * STEP;
      if (horizontal) wall(put, mb, p, at, r, at, 0, dir, GROUND_Y, EDGE_BOTTOM, GROUND_EDGE);
      else wall(put, mb, at, p, at, r, dir, 0, GROUND_Y, EDGE_BOTTOM, GROUND_EDGE);
      p = r;
      if (end) break;
    }
  }
}

/** Is there land and water in the picture of a tile? (one texel in four rows and columns is looked at) */
function hasShore(o, e, n) {
  if (!o.alpha || !(o.width > 1 && o.height > 1)) return false;
  const px = (o.rect.maxE - o.rect.minE) / o.width;
  const x0 = Math.max(0, Math.floor((e - o.rect.minE) / px));
  const x1 = Math.min(o.width - 1, Math.ceil((e + o.tileSize - o.rect.minE) / px));
  const y0 = Math.max(0, Math.floor((o.rect.maxN - n - o.tileSize) / px));
  const y1 = Math.min(o.height - 1, Math.ceil((o.rect.maxN - n) / px));
  let land = false;
  let water = false;
  for (let y = y0; y <= y1 && !(land && water); y += 4) {
    for (let x = x0; x <= x1; x += 4) {
      if (o.alpha[y * o.width + x] < 128) water = true;
      else land = true;
    }
  }
  return land && water;
}

/**
 * A vertical quad on the plan segment a -> b, facing the plan direction (nx, ny), counter-clockwise seen from
 * that side. `bottomB`: its lower edge at b where that is not the one at a.
 */
function wall(put, mb, ax, ay, bx, by, nx, ny, top, bottom, kind, bottomB = bottom) {
  const qx = Math.round(nx * 127);
  const qz = Math.round(-ny * 127);
  // with the face towards +n (plan right of a -> b when (nx, ny) is the right normal) the order a, b is
  // counter-clockwise seen from outside when (b - a) x up points along n; fix the order from the sign
  const cross = (bx - ax) * ny - (by - ay) * nx; // < 0: n on the right of a -> b
  const [px0, py0, px1, py1] = cross < 0 ? [ax, ay, bx, by] : [bx, by, ax, ay];
  const v0 = put(px0, cross < 0 ? bottom : bottomB, -py0, qx, 0, qz, kind);
  const v1 = put(px1, cross < 0 ? bottomB : bottom, -py1, qx, 0, qz, kind);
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
