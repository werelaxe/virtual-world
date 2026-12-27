/**
 * The world beyond the baked data (DOM-free: runs in a worker, and in node for the unit tests).
 *
 * The data cover a rectangle of the city (`manifest.overview`). Beyond it the player must still see a world without an edge,
 * from the street and from two kilometres up. What lies there is a table of the city, `theCity().outer`
 * (`src/cities/<id>/outer.js`, neutral: nothing but land):
 * - `sea`: one polygon of open water, `lands`: polygons of land inside it; `rivers`: centre lines `{ w, pts }`;
 * - `districts`: the housing estates `{ e, n, r, tall }` (towers of 9 to 25 storeys standing in green yards), then forest and
 *   fields that rise gently, all of it melting into the haze; `rise(h, e, n)`: the hills on top of that slow rise;
 * - `needle`: one skyscraper far off `{ e, n, h }`, or null.
 * Every channel that crosses the edge of the data runs on for a short way whatever the table says.
 *
 * `outerMap(opts)` returns the map as a texture (`r` water coverage, `g` openness of the water, `b` how much
 * city stands there, `a` 255) and a mesh of the towers in the far layout of src/world/far/build.js.
 * Coordinates: planar metres east and north of the city origin.
 */
import { MeshBuf } from '../geom/meshbuf.js';
import { srgbToLinearByte } from '../palette.js';
import { Rng, seedFrom } from '../../core/rng.js';
import { FAR_LAYOUT, KIND_WALL, KIND_ROOF, KIND_GLASS, FLAG_SOVIET, FLAG_MODERN, FLAG_LANDMARK } from './build.js';
import { GROUND_LAYOUT, SKIRT_BOTTOM, bilinear } from './ground.js';
import { isoLines, simplifyIso } from './contour.js';
import { theCity } from '../../cities/index.js';

/**
 * Point-in-polygon (even-odd) for a list of [e, n] points.
 * @param {number} x @param {number} y @param {number[][]} poly
 */
export function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance from a point to a polyline. */
function polylineDistance(x, y, pts) {
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const ax = pts[k][0];
    const ay = pts[k][1];
    const dx = pts[k + 1][0] - ax;
    const dy = pts[k + 1][1] - ay;
    const L2 = dx * dx + dy * dy;
    let t = L2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best) best = d;
  }
  return best;
}

/** Distance from a point outside a rectangle to it (0 inside). */
function rectDistance(x, y, r) {
  const dx = Math.max(r.minE - x, 0, x - r.maxE);
  const dy = Math.max(r.minN - y, 0, y - r.maxN);
  return Math.hypot(dx, dy);
}

/**
 * Water edges of the data: runs of water along each side of the overview, from a ground map.
 * @param {(e: number, n: number) => number} ground 2 = water
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 * @param {number} [step] sampling step, metres
 * @returns {{side: string, a: number, b: number}[]} `a..b` along the side (e for north/south, n for west/east)
 */
export function edgeRuns(ground, rect, step = 5) {
  const out = [];
  const inset = 2;
  const sides = [
    { side: 'north', from: rect.minE, to: rect.maxE, at: (t) => [t, rect.maxN - inset] },
    { side: 'south', from: rect.minE, to: rect.maxE, at: (t) => [t, rect.minN + inset] },
    { side: 'west', from: rect.minN, to: rect.maxN, at: (t) => [rect.minE + inset, t] },
    { side: 'east', from: rect.minN, to: rect.maxN, at: (t) => [rect.maxE - inset, t] },
  ];
  for (const s of sides) {
    let start = null;
    for (let t = s.from; t <= s.to + 1e-6; t += step) {
      const [e, n] = s.at(t);
      const w = ground(e, n) === 2;
      if (w && start === null) start = t;
      if ((!w || t + step > s.to) && start !== null) {
        const end = w ? t : t - step;
        if (end - start >= 30) out.push({ side: s.side, a: start, b: end });
        start = null;
      }
    }
  }
  return out;
}

/**
 * Water at a planar point beyond the data, 0 or 1.
 * @param {number} e @param {number} n
 * @param {{side: string, a: number, b: number}[]} runs water edges of the data (short continuations)
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 */
export function outerWater(e, n, runs, rect) {
  const { sea, lands, rivers } = theCity().outer;
  for (const land of lands) if (inPolygon(e, n, land)) return 0;
  if (sea && inPolygon(e, n, sea)) return 1;
  for (const r of rivers) if (polylineDistance(e, n, r.pts) < r.w / 2) return 1;
  // every other channel that leaves the data runs on for a few hundred metres and ends in a rounded pool
  for (const run of runs) if (stubWater(e, n, run, rect)) return 1;
  return 0;
}

/** How much city stands at a planar point beyond the data, 0..1 (the housing estates). */
export function cityAmount(e, n, rect) {
  let c = 0;
  for (const d of theCity().outer.districts) {
    const r = Math.hypot(e - d.e, n - d.n) / d.r;
    c = Math.max(c, 1 - smooth(0.55, 1.0, r));
  }
  // the old city continues for a while past the edge of the data whatever the districts say
  const edge = rectDistance(e, n, rect);
  c = Math.max(c, 1 - smooth(600, 2600, edge));
  return c;
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Height of the land beyond the data, metres above the water... of the world: y of the far ground. 0.15 (the
 * kerb height, the level of the city) at the edge of the data, then a slow rise and the hills of the city's own table.
 * @param {number} e @param {number} n
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 * @param {number} [base] height at the edge of the data
 */
export function outerHeight(e, n, rect, base = 0.15) {
  const d = rectDistance(e, n, rect);
  if (d <= 0) return base;
  let h = 6 * smooth(400, 6000, d);
  const { rise } = theCity().outer;
  if (rise) h = rise(h, e, n);
  return base + h;
}

/** Fill a polygon into a raster (even-odd, texel centres) with `value`. */
function fillPolygon(raster, size, bounds, poly, value) {
  const px = (bounds.maxE - bounds.minE) / size;
  const xs = [];
  for (let y = 0; y < size; y++) {
    const n = bounds.maxN - (y + 0.5) * px;
    xs.length = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const yi = poly[i][1];
      const yj = poly[j][1];
      if (yi > n !== yj > n) xs.push(poly[i][0] + ((poly[j][0] - poly[i][0]) * (n - yi)) / (yj - yi));
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil((xs[k] - bounds.minE) / px - 0.5));
      const x1 = Math.min(size - 1, Math.floor((xs[k + 1] - bounds.minE) / px - 0.5));
      for (let x = x0; x <= x1; x++) raster[y * size + x] = value;
    }
  }
}

/** Visit the texels of a raster inside a planar box: fn(index, e, n). */
function eachTexel(size, bounds, minE, minN, maxE, maxN, fn) {
  const px = (bounds.maxE - bounds.minE) / size;
  const x0 = Math.max(0, Math.floor((minE - bounds.minE) / px));
  const x1 = Math.min(size - 1, Math.ceil((maxE - bounds.minE) / px));
  const y0 = Math.max(0, Math.floor((bounds.maxN - maxN) / px));
  const y1 = Math.min(size - 1, Math.ceil((bounds.maxN - minN) / px));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) fn(y * size + x, bounds.minE + (x + 0.5) * px, bounds.maxN - (y + 0.5) * px);
  }
}

/**
 * Water beyond the data as a raster of 0 / 1 at texel centres (row 0 = north): the same answer as
 * `outerWater` at every texel centre, made by filling polygons instead of testing every texel.
 */
export function waterRaster(size, bounds, runs, rect) {
  const raster = new Uint8Array(size * size);
  const { sea, lands, rivers } = theCity().outer;
  if (sea) fillPolygon(raster, size, bounds, sea, 1);
  for (const r of rivers) {
    const hw = r.w / 2;
    for (let k = 0; k + 1 < r.pts.length; k++) {
      const [ax, ay] = r.pts[k];
      const [bx, by] = r.pts[k + 1];
      const seg = [r.pts[k], r.pts[k + 1]];
      eachTexel(size, bounds, Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw, (i, e, n) => {
        if (!raster[i] && polylineDistance(e, n, seg) < hw) raster[i] = 1;
      });
    }
  }
  for (const run of runs) {
    const w = run.b - run.a;
    const len = Math.min(700, 150 + w * 1.5);
    let box;
    if (run.side === 'north') box = [run.a, rect.maxN - 60, run.b, rect.maxN + len];
    else if (run.side === 'south') box = [run.a, rect.minN - len, run.b, rect.minN + 60];
    else if (run.side === 'west') box = [rect.minE - len, run.a, rect.minE + 60, run.b];
    else box = [rect.maxE - 60, run.a, rect.maxE + len, run.b];
    eachTexel(size, bounds, box[0], box[1], box[2], box[3], (i, e, n) => {
      if (!raster[i] && stubWater(e, n, run, rect)) raster[i] = 1;
    });
  }
  for (const land of lands) fillPolygon(raster, size, bounds, land, 0);
  return raster;
}

/** The short continuation of a channel that leaves the data (see `outerWater`). */
function stubWater(e, n, run, rect) {
  const w = run.b - run.a;
  const len = Math.min(700, 150 + w * 1.5);
  const mid = (run.a + run.b) / 2;
  let along;
  let across;
  if (run.side === 'north') {
    along = n - rect.maxN;
    across = e - mid;
  } else if (run.side === 'south') {
    along = rect.minN - n;
    across = e - mid;
  } else if (run.side === 'west') {
    along = rect.minE - e;
    across = n - mid;
  } else {
    along = e - rect.maxE;
    across = n - mid;
  }
  if (along < -50 || along > len) return false;
  const taper = 1 - Math.max(0, along - (len - w / 2)) / (w / 2);
  return Math.abs(across) <= (w / 2) * Math.sqrt(Math.max(0, taper));
}

/**
 * @typedef {Object} OuterOptions
 * @property {{minE: number, minN: number, maxE: number, maxN: number}} rect the data rectangle (manifest.overview)
 * @property {number} [size] texture size, texels (default 2048)
 * @property {number} [half] half size of the mapped square, metres (default 32000)
 * @property {{side: string, a: number, b: number}[]} [runs] water edges of the data
 * @property {number} [towers] density of the housing towers, 0..1 (0: none)
 * @property {number} [base] height of the land at the edge of the data (default 0.08, the far ground)
 */

/**
 * @typedef {Object} OuterResult
 * @property {Uint8Array} map RGBA texels, row 0 = north
 * @property {number} size
 * @property {{minE: number, minN: number, maxE: number, maxN: number}} bounds planar bounds of the map
 * @property {import('../geom/meshbuf.js').MeshData|null} mesh towers and the needle, planar origin; null when nothing stands there
 * @property {number} towers number of towers
 * @property {import('../geom/meshbuf.js').MeshData} land the land grid and its shore skirts (`buildOuterLand`)
 * @property {number} skirts number of shore skirt quads
 */

/**
 * The map and the buildings of the world beyond the data.
 * @param {OuterOptions} opts
 * @returns {OuterResult}
 */
export function outerMap(opts) {
  const rect = opts.rect;
  const size = opts.size || 2048;
  const half = opts.half || 32000;
  const runs = opts.runs || [];
  const ce = (rect.minE + rect.maxE) / 2;
  const cn = (rect.minN + rect.maxN) / 2;
  const bounds = { minE: ce - half, maxE: ce + half, minN: cn - half, maxN: cn + half };
  const px = (2 * half) / size;
  const map = new Uint8Array(size * size * 4);
  // water as 0 / 1 per texel: the land and the water plane both cut on its bilinear 0.5 iso-line, the skirts
  // stand on that line (contour.js)
  const raster = waterRaster(size, bounds, runs, rect);
  const water = new Float32Array(size * size);
  for (let k = 0; k < water.length; k++) water[k] = raster[k];
  const open = openness(water, size, Math.max(1, Math.round(900 / px)));
  for (let y = 0; y < size; y++) {
    const n = bounds.maxN - (y + 0.5) * px;
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      const e = bounds.minE + (x + 0.5) * px;
      map[k * 4] = raster[k] ? 255 : 0;
      map[k * 4 + 1] = Math.round(open[k] * 255);
      map[k * 4 + 2] = Math.round(cityAmount(e, n, rect) * 255);
      map[k * 4 + 3] = 255;
    }
  }
  const built = buildOuterMesh(rect, runs, opts.towers === undefined ? 1 : opts.towers);
  const land = buildOuterLand(rect, bounds, map, size, opts.base === undefined ? 0.08 : opts.base);
  return { map, size, bounds, mesh: built.mesh, towers: built.towers, land: land.mesh, skirts: land.skirts };
}

/** Grid lines of one axis: `lo..hi`, through `min` and `max`, 500 m apart between them, wider and wider outside. */
export function outerAxis(min, max, lo, hi) {
  const out = [];
  const step = (d) => 100 + 0.08 * d;
  const below = [];
  for (let x = min; x > lo; ) {
    x = Math.max(lo, x - step(min - x));
    below.push(x);
  }
  for (let k = below.length - 1; k >= 0; k--) out.push(below[k]);
  const nIn = Math.max(1, Math.ceil((max - min) / 500));
  for (let k = 0; k <= nIn; k++) out.push(min + ((max - min) * k) / nIn);
  for (let x = max; x < hi; ) {
    x = Math.min(hi, x + step(x - max));
    out.push(x);
  }
  return out;
}

/**
 * The land beyond the data: a grid around the data rectangle (a hole where the far ground lies) at
 * `outerHeight`, and skirts on the shore line of the map (contour.js) from just above the land down under the
 * water. In world coordinates (x = e, z = -n), layout `GROUND_LAYOUT` (`aFarGround` 0 land, 1 skirt).
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} bounds of the map
 * @param {Uint8Array} map RGBA of `outerMap` (r: water 0 / 255)
 * @param {number} size
 * @param {number} base height at the edge of the data
 */
export function buildOuterLand(rect, bounds, map, size, base) {
  const xs = outerAxis(rect.minE, rect.maxE, bounds.minE, bounds.maxE);
  const ys = outerAxis(rect.minN, rect.maxN, bounds.minN, bounds.maxN);
  const nx = xs.length;
  const ny = ys.length;
  const hgt = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) hgt[j * nx + i] = outerHeight(xs[i], ys[j], rect, base);
  const mb = new MeshBuf(GROUND_LAYOUT, 16384);
  const put = (x, y, z, qx, qy, qz, kind) => {
    const v = mb.vertex();
    const a = mb.a;
    a.position[v * 3] = x;
    a.position[v * 3 + 1] = y;
    a.position[v * 3 + 2] = z;
    a.normal[v * 3] = qx;
    a.normal[v * 3 + 1] = qy;
    a.normal[v * 3 + 2] = qz;
    a.aFarGround[v] = kind;
    return v;
  };
  // vertices of the grid with the normal of the height field
  const vid = new Int32Array(nx * ny).fill(-1);
  const vertexAt = (i, j) => {
    const k = j * nx + i;
    if (vid[k] >= 0) return vid[k];
    const e = xs[i];
    const n = ys[j];
    const d = 40;
    const gx = (outerHeight(e + d, n, rect, base) - outerHeight(e - d, n, rect, base)) / (2 * d);
    const gy = (outerHeight(e, n + d, rect, base) - outerHeight(e, n - d, rect, base)) / (2 * d);
    // world normal of y = h(e, n), z = -n: (-dh/de, 1, dh/dn)
    const L = Math.hypot(gx, 1, gy);
    vid[k] = put(e, hgt[k], -n, q8(-gx / L), q8(1 / L), q8(gy / L), 0);
    return vid[k];
  };
  for (let j = 0; j + 1 < ny; j++) {
    for (let i = 0; i + 1 < nx; i++) {
      const ce = (xs[i] + xs[i + 1]) / 2;
      const cn = (ys[j] + ys[j + 1]) / 2;
      if (ce > rect.minE && ce < rect.maxE && cn > rect.minN && cn < rect.maxN) continue;
      const a = vertexAt(i, j);
      const b = vertexAt(i + 1, j);
      const c = vertexAt(i + 1, j + 1);
      const d = vertexAt(i, j + 1);
      mb.tri(a, b, c);
      mb.tri(a, c, d);
    }
  }
  // the height of the grid surface at a point, exactly as the triangles above interpolate it
  const surface = (e, n) => {
    const i = Math.min(nx - 2, Math.max(0, upperBound(xs, e) - 1));
    const j = Math.min(ny - 2, Math.max(0, upperBound(ys, n) - 1));
    const fx = Math.min(1, Math.max(0, (e - xs[i]) / (xs[i + 1] - xs[i])));
    const fy = Math.min(1, Math.max(0, (n - ys[j]) / (ys[j + 1] - ys[j])));
    const ha = hgt[j * nx + i];
    const hb = hgt[j * nx + i + 1];
    const hc = hgt[(j + 1) * nx + i + 1];
    const hd = hgt[(j + 1) * nx + i];
    return fx >= fy ? ha + fx * (hb - ha) + fy * (hc - hb) : ha + fy * (hd - ha) + fx * (hc - hd);
  };
  // shore skirts on the 0.5 line of the water channel
  const r = new Uint8Array(size * size);
  for (let k = 0; k < r.length; k++) r[k] = map[k * 4];
  const px = (bounds.maxE - bounds.minE) / size;
  let skirts = 0;
  for (const line of isoLines(r, size, size, 127.5)) {
    const s = simplifyIso(line, 0.6);
    const p = s.pts;
    const n = p.length >> 1;
    const segs = s.closed ? n : n - 1;
    for (let k = 0; k < segs; k++) {
      const k1 = (k + 1) % n;
      const x0 = p[2 * k];
      const y0 = p[2 * k + 1];
      const x1 = p[2 * k1];
      const y1 = p[2 * k1 + 1];
      const L = Math.hypot(x1 - x0, y1 - y0);
      if (L < 1e-6) continue;
      const ae = bounds.minE + (x0 + 0.5) * px;
      const an = bounds.maxN - (y0 + 0.5) * px;
      const be = bounds.minE + (x1 + 0.5) * px;
      const bn = bounds.maxN - (y1 + 0.5) * px;
      const me = (ae + be) / 2;
      const mn = (an + bn) / 2;
      // inside the data the overview decides (the far ground has its own skirts)
      if (me > rect.minE && me < rect.maxE && mn > rect.minN && mn < rect.maxN) continue;
      const tx = (y1 - y0) / L;
      const ty = -(x1 - x0) / L;
      const wPlus = bilinear(r, size, size, (x0 + x1) / 2 + tx * 0.7, (y0 + y1) / 2 + ty * 0.7);
      const wMinus = bilinear(r, size, size, (x0 + x1) / 2 - tx * 0.7, (y0 + y1) / 2 - ty * 0.7);
      // face the water; plan direction of (tx, ty) in texels is (tx, -ty)
      const sgn = wPlus >= wMinus ? 1 : -1;
      const fe = sgn * tx;
      const fn = -sgn * ty;
      skirtQuad(put, mb, ae, an, be, bn, fe, fn, surface(ae, an) + 0.4, surface(be, bn) + 0.4);
      skirts++;
    }
  }
  return { mesh: mb.finish(), skirts };
}

/** First index whose value is greater than x (sorted ascending). */
function upperBound(arr, x) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** A skirt: vertical quad on a -> b (plan) facing (fe, fn), from `SKIRT_BOTTOM` up to the given tops. */
function skirtQuad(put, mb, ae, an, be, bn, fe, fn, topA, topB) {
  const qx = q8(fe);
  const qz = q8(-fn);
  const cross = (be - ae) * fn - (bn - an) * fe; // < 0: the face is on the right of a -> b
  const [pe0, pn0, pe1, pn1, t0, t1] = cross < 0 ? [ae, an, be, bn, topA, topB] : [be, bn, ae, an, topB, topA];
  const v0 = put(pe0, SKIRT_BOTTOM, -pn0, qx, 0, qz, 1);
  const v1 = put(pe1, SKIRT_BOTTOM, -pn1, qx, 0, qz, 1);
  const v2 = put(pe1, t1, -pn1, qx, 0, qz, 1);
  const v3 = put(pe0, t0, -pn0, qx, 0, qz, 1);
  mb.tri(v0, v1, v2);
  mb.tri(v0, v2, v3);
}

/** Openness of water texels: how far the open water reaches around, 0 narrow .. 1 open bay. */
function openness(water, size, r) {
  const out = new Float32Array(size * size);
  // a cheap separable box blur of the water coverage, twice
  const tmp = new Float32Array(size * size);
  const blur = (src, dst, horizontal) => {
    for (let a = 0; a < size; a++) {
      let sum = 0;
      for (let b = -r; b <= r; b++) {
        const bb = Math.min(size - 1, Math.max(0, b));
        sum += horizontal ? src[a * size + bb] : src[bb * size + a];
      }
      for (let b = 0; b < size; b++) {
        if (horizontal) dst[a * size + b] = sum / (2 * r + 1);
        else dst[b * size + a] = sum / (2 * r + 1);
        const add = Math.min(size - 1, b + r + 1);
        const sub = Math.max(0, b - r);
        sum += horizontal ? src[a * size + add] - src[a * size + sub] : src[add * size + a] - src[sub * size + a];
      }
    }
  };
  blur(water, tmp, true);
  blur(tmp, out, false);
  for (let k = 0; k < out.length; k++) out[k] = smooth(0.55, 0.95, out[k]);
  return out;
}

const q8 = (v) => {
  const r = Math.round(v * 127);
  return r < -127 ? -127 : r > 127 ? 127 : r;
};
const lin = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [srgbToLinearByte((v >> 16) & 255), srgbToLinearByte((v >> 8) & 255), srgbToLinearByte(v & 255)];
};
/** Panel and brick colours of the Soviet estates (architecture.md 5.5, `panel*`, `silicate`). */
const TOWER_WALLS = ['#bebdb6', '#cfc6b2', '#d8cf9e', '#afc3cf', '#b4c8b5', '#cfcdc5', '#b9b6ad', '#d6bfb3', '#e6e5e0', '#8e9196'].map(lin);
const TOWER_ROOF = lin('#4a4b4c');

function put(mb, v, x, y, z, nx, ny, nz, c, u, s, kind, lv, seed, flags) {
  const a = mb.a;
  a.position[v * 3] = x;
  a.position[v * 3 + 1] = y;
  a.position[v * 3 + 2] = z;
  a.normal[v * 3] = q8(nx);
  a.normal[v * 3 + 1] = q8(ny);
  a.normal[v * 3 + 2] = q8(nz);
  a.color[v * 3] = c[0];
  a.color[v * 3 + 1] = c[1];
  a.color[v * 3 + 2] = c[2];
  a.uv[v * 2] = u;
  a.uv[v * 2 + 1] = s;
  a.aFar[v * 4] = kind;
  a.aFar[v * 4 + 1] = lv;
  a.aFar[v * 4 + 2] = seed;
  a.aFar[v * 4 + 3] = flags;
}

/**
 * A box tower: footprint centre (e, n) planar, length L, depth D, height H, rotation `rot` (radians).
 * World coordinates: x = e, z = -n.
 */
function tower(mb, e, n, L, D, H, base, rot, storey, c, seed, flags, kind = KIND_WALL) {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  const corners = [
    [-L / 2, -D / 2],
    [L / 2, -D / 2],
    [L / 2, D / 2],
    [-L / 2, D / 2],
  ].map(([a, b]) => [e + a * cs - b * sn, n + a * sn + b * cs]);
  const lv = Math.min(255, Math.round(H / storey));
  let along = 0;
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 4];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / len;
    const ny = -(bx - ax) / len;
    const v = mb.vertices(4);
    const s0 = (base - Math.max(base, 0)) / storey;
    put(mb, v, ax, base, -ay, nx, 0, -ny, c, along, s0, kind, lv, seed, flags);
    put(mb, v + 1, bx, base, -by, nx, 0, -ny, c, along + len, s0, kind, lv, seed, flags);
    put(mb, v + 2, bx, H, -by, nx, 0, -ny, c, along + len, H / storey, kind, lv, seed, flags);
    put(mb, v + 3, ax, H, -ay, nx, 0, -ny, c, along, H / storey, kind, lv, seed, flags);
    mb.tri(v, v + 1, v + 2);
    mb.tri(v, v + 2, v + 3);
    along += len;
  }
  const v = mb.vertices(4);
  for (let k = 0; k < 4; k++) put(mb, v + k, corners[k][0], H, -corners[k][1], 0, 1, 0, TOWER_ROOF, 0, -1, KIND_ROOF, lv, seed, flags);
  mb.tri(v, v + 1, v + 2);
  mb.tri(v, v + 2, v + 3);
}

/** The needle: five-sided, of glass, it twists by 90 degrees as it tapers to a point. */
function needleTower(mb, base, { e, n, h }) {
  const sides = 5;
  const rings = 24;
  const r0 = 40;
  const c = lin('#9fb6c8');
  const seed = 77;
  const pts = [];
  for (let k = 0; k <= rings; k++) {
    const t = k / rings;
    const y = base + t * (h - base);
    // tapers slowly, then fast into the spire above the last floor (about 360 m)
    const r = t < 0.78 ? r0 * (1 - 0.55 * t) : r0 * 0.571 * Math.max(0.02, (1 - t) / 0.22);
    const twist = t * Math.PI / 2;
    const ring = [];
    for (let s = 0; s < sides; s++) {
      const a = twist + (s / sides) * Math.PI * 2;
      ring.push([e + Math.cos(a) * r, n + Math.sin(a) * r, y]);
    }
    pts.push(ring);
  }
  for (let k = 0; k < rings; k++) {
    for (let s = 0; s < sides; s++) {
      const a = pts[k][s];
      const b = pts[k][(s + 1) % sides];
      const cc = pts[k + 1][(s + 1) % sides];
      const d = pts[k + 1][s];
      // world positions
      const P = [a, b, cc, d].map((p) => [p[0], p[2], -p[1]]);
      const ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], uz = P[1][2] - P[0][2];
      const wx = P[3][0] - P[0][0], wy = P[3][1] - P[0][1], wz = P[3][2] - P[0][2];
      let nx = uy * wz - uz * wy;
      let ny = uz * wx - ux * wz;
      let nz = ux * wy - uy * wx;
      const L = Math.hypot(nx, ny, nz) || 1;
      nx /= L;
      ny /= L;
      nz /= L;
      const v = mb.vertices(4);
      const st = 4.2;
      for (let q = 0; q < 4; q++) put(mb, v + q, P[q][0], P[q][1], P[q][2], nx, ny, nz, c, (s + (q === 1 || q === 2 ? 1 : 0)) * 20, (P[q][1] - base) / st, KIND_GLASS, 87, seed, FLAG_MODERN | FLAG_LANDMARK);
      // counter-clockwise from outside: a, b, c, d go round the ring counter-clockwise seen from above
      mb.tri(v, v + 1, v + 2);
      mb.tri(v, v + 2, v + 3);
    }
  }
}

/** What stands past the edge of the data where the city has no table of districts. */
const OLD_CITY = { tall: 0.25 };

/**
 * Towers of the housing estates beyond the data and the needle, in planar-origin world coordinates.
 * @param {{minE: number, minN: number, maxE: number, maxN: number}} rect
 * @param {Object[]} runs
 * @param {number} density 0..1
 */
export function buildOuterMesh(rect, runs, density) {
  const { districts, needle } = theCity().outer;
  const mb = new MeshBuf(FAR_LAYOUT, 4096);
  let towers = 0;
  if (density > 0) {
    // one candidate per cell of a 260 m grid, kept by the amount of city there
    const cell = 260;
    const reach = 17000;
    for (let gy = Math.floor((rect.minN - reach) / cell); gy <= Math.ceil((rect.maxN + reach) / cell); gy++) {
      for (let gx = Math.floor((rect.minE - reach) / cell); gx <= Math.ceil((rect.maxE + reach) / cell); gx++) {
        const r = new Rng(seedFrom('outer-tower', gx, gy));
        const e = (gx + 0.15 + 0.7 * r.next()) * cell;
        const n = (gy + 0.15 + 0.7 * r.next()) * cell;
        if (rectDistance(e, n, rect) < 350) continue;
        const city = cityAmount(e, n, rect);
        if (r.next() > city * 0.9 * density) continue;
        // keep off the water and its banks
        let wet = false;
        for (const [de, dn] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60], [110, 110], [-110, -110]]) {
          if (outerWater(e + de, n + dn, runs, rect)) {
            wet = true;
            break;
          }
        }
        if (wet) continue;
        const base = outerHeight(e, n, rect) - 1.5;
        let district = districts[0] || OLD_CITY;
        let best = Infinity;
        for (const d of districts) {
          const dd = Math.hypot(e - d.e, n - d.n) / d.r;
          if (dd < best) {
            best = dd;
            district = d;
          }
        }
        const tall = r.next() < district.tall;
        const slab = !tall && r.next() < 0.6;
        const storeys = tall ? r.int(16, 25) : slab ? (r.next() < 0.5 ? 9 : 12) : r.int(5, 14);
        const storey = 2.8;
        const H = base + 1.5 + storeys * storey + 1.2;
        const L = slab ? r.int(60, 150) : tall ? r.int(20, 30) : r.int(14, 36);
        const D = slab ? 12 + r.int(0, 2) : tall ? r.int(16, 24) : r.int(12, 16);
        // estates follow the street grid of their district: a few orientations, not random
        const rot = (Math.floor(r.next() * 3) * Math.PI) / 2 + seedFrom('grid', Math.floor(e / 1500), Math.floor(n / 1500)) % 7 * 0.11;
        const c = TOWER_WALLS[r.int(0, TOWER_WALLS.length - 1)];
        tower(mb, e, n, L, D, H, base, rot, storey, c, seedFrom('tower', gx, gy) & 255, tall ? FLAG_MODERN : FLAG_SOVIET);
        towers++;
        // a second slab in the same yard
        if (slab && r.next() < 0.5) {
          const off = D + 22 + r.int(0, 20);
          const e2 = e - Math.sin(rot) * off;
          const n2 = n + Math.cos(rot) * off;
          if (!outerWater(e2, n2, runs, rect)) {
            tower(mb, e2, n2, L, D, H, base, rot, storey, TOWER_WALLS[r.int(0, TOWER_WALLS.length - 1)], (seedFrom('tower2', gx, gy) & 255), FLAG_SOVIET);
            towers++;
          }
        }
      }
    }
  }
  if (needle) needleTower(mb, outerHeight(needle.e, needle.n, rect) - 2, needle);
  return { mesh: towers || needle ? mb.finish() : null, towers };
}
