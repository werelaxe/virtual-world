/**
 * The height field of a city with hills, for the worker tasks and the main thread (pure, DOM-free; design:
 * docs/design/relief.md §4.1, §4.6).
 *
 * **Frame.** Everything in the city keeps y = height above the local ground (0 = roadway, 0.15 = pavement). The vertex
 * stage adds the ground (`src/world/relief/shader.js`): `y_drawn = y + H(x, z) - H(camera)`. So a builder has three cases:
 *
 * 1. *Things that follow the ground* (ground, paint, kerbs, rails, fences, far ground): positions as in a flat city, but no
 *    triangle may cross a line of the lattice, or it cuts through the hill: `cut(mesh, field)`. Triangle soups and polylines:
 *    `cutSoup`, `crossings`. Ground polygons are cheaper cut cell by cell before they are triangulated (`geom/clip.js`).
 *    Their material takes the smooth normal of the hill: `reliefMode(material, 'normal')` of `src/world/relief.js`.
 * 2. *Rigid things* (houses, roofs, landmarks, signs, bridges): build them level, then `field.rigidify(positions, base)`, with
 *    `base` = metres above sea of their y = 0. The shader adds H back and every horizontal is level again.
 * 3. *Small things* (lamps, people, cars, trees): nothing to do.
 *
 * ```js
 * const field = fieldOf(tile);            // null in a flat city: then do exactly what was done before
 * if (field) mesh = cut(mesh, field);
 * ```
 * Coordinates are tile-local world metres: x east, z **south**, from the south-west corner (z = -north, 0 to -250), the frame of
 * all tile meshes. `fieldOfPatch` gives the same in any frame (far tiles, landmarks).
 *
 * **The lattice.** Posts every 25 m on multiples of 25 m from the city origin, so tile borders carry posts. In a cell with
 * fractions u (east) and v (north): `u >= v: a + (b-a)u + (d-b)v`, else `a + (c-a)v + (d-c)u` (a south-west, b south-east,
 * c north-west, d north-east). The same function runs in GLSL and in `tools/relief.py`. Its lines in a tile: `x = 25k`,
 * `z = 25k`, `x + z = 25k` (the diagonal).
 *
 * `tile.h` (put there by `tiles.loadChunk`): `{ o, w, b }`, posts `o .. o + w - 1` in both directions counted from the tile's corner
 * (300 m past every border), `b` = base64 of Uint16 little-endian: `w * w` land heights, row 0 in the south, then `w * w` drops.
 */
import { clipTrianglesByLevels } from '../geom/clip.js';

/** Distance of the posts, metres. */
export const STEP = 25;
/** Metres per unit of the stored numbers. */
export const UNIT = 0.02;
/** Posts past every border of a tile: 300 m. A house belongs to the tile of its centre and hangs over by less. */
export const MARGIN = 12;
/** Water level of the flat frame where the field knows no water (and everywhere in a flat city). */
export const FLAT_WATER = -2.6;
/** A vertex this near a line of the lattice counts as lying on it, metres. */
const ON_LINE = 2e-4;

/**
 * Height at fractions of the lattice: `px`, `py` = east, north in steps from post (0, 0). Outside, the border goes on level.
 * @param {ArrayLike<number>} a posts, row 0 in the south @param {number} w @param {number} h
 * @param {number} px @param {number} py @param {number} [stride] numbers per post @param {number} [c] which of them
 */
export function lattice(a, w, h, px, py, stride = 1, c = 0) {
  if (!(px > 0)) px = 0;
  else if (px > w - 1) px = w - 1;
  if (!(py > 0)) py = 0;
  else if (py > h - 1) py = h - 1;
  const i = Math.min(Math.floor(px), w - 2);
  const j = Math.min(Math.floor(py), h - 2);
  const u = px - i;
  const v = py - j;
  const k = (j * w + i) * stride + c;
  const s = a[k];
  const d = a[k + w * stride + stride];
  if (u >= v) {
    const b = a[k + stride];
    return s + (b - s) * u + (d - b) * v;
  }
  const e = a[k + w * stride];
  return s + (e - s) * v + (d - e) * u;
}

/** Slope at a post (central differences, one-sided on the border), units per step. */
function postSlope(a, w, h, i, j, stride, c, north) {
  if (north) {
    const n = Math.min(h - 1, j + 1);
    const s = Math.max(0, j - 1);
    return (a[(n * w + i) * stride + c] - a[(s * w + i) * stride + c]) / (n - s);
  }
  const e = Math.min(w - 1, i + 1);
  const m = Math.max(0, i - 1);
  return (a[(j * w + e) * stride + c] - a[(j * w + m) * stride + c]) / (e - m);
}

/**
 * Smooth slope (bilinear between the slopes at the posts, what the ground shader tilts its normals by), units per step.
 * `out[0]` towards east, `out[1]` towards north.
 */
export function latticeSlope(a, w, h, px, py, out, stride = 1, c = 0) {
  if (!(px > 0)) px = 0;
  else if (px > w - 1) px = w - 1;
  if (!(py > 0)) py = 0;
  else if (py > h - 1) py = h - 1;
  const i = Math.min(Math.floor(px), w - 2);
  const j = Math.min(Math.floor(py), h - 2);
  const u = px - i;
  const v = py - j;
  for (let k = 0; k < 2; k++) {
    const s = postSlope(a, w, h, i, j, stride, c, k === 1);
    const b = postSlope(a, w, h, i + 1, j, stride, c, k === 1);
    const e = postSlope(a, w, h, i, j + 1, stride, c, k === 1);
    const d = postSlope(a, w, h, i + 1, j + 1, stride, c, k === 1);
    out[k] = (s + (b - s) * u) * (1 - v) + (e + (d - e) * u) * v;
  }
  return out;
}

/** The ground of one piece of the city in a local frame (x east, z south). */
export class Field {
  /**
   * @param {{land: ArrayLike<number>, drop: ArrayLike<number>, w: number, h: number}} posts raw numbers (UNIT metres), row 0 in the south
   * @param {number} e east of post (0, 0) in the local frame, metres @param {number} n its north (z = -n)
   */
  constructor(posts, e, n) {
    this.land = posts.land;
    this.water = posts.drop;
    this.w = posts.w;
    this.rows = posts.h;
    this.e = e;
    this.n = n;
    this.step = STEP;
  }

  /** Metres above sea of the ground (the roadway, y = 0) at a point. */
  h(x, z) {
    return UNIT * lattice(this.land, this.w, this.rows, (x - this.e) / STEP, (-z - this.n) / STEP);
  }

  /** Ground minus water level, metres; 0 farther than 60 m from any water. */
  drop(x, z) {
    return UNIT * lattice(this.water, this.w, this.rows, (x - this.e) / STEP, (-z - this.n) / STEP);
  }

  /** y of the water surface at a point (flat frame): `-drop`; FLAT_WATER where there is no water near. */
  waterY(x, z) {
    const d = this.drop(x, z);
    return d > 0 ? -d : FLAT_WATER;
  }

  /**
   * Smooth slope of the ground: `out[0]` = metres up per metre east (+x), `out[1]` per metre **south** (+z).
   * The normal of the hill is `(-out[0], 1, -out[1])`, normalised.
   */
  grad(x, z, out = [0, 0]) {
    latticeSlope(this.land, this.w, this.rows, (x - this.e) / STEP, (-z - this.n) / STEP, out);
    out[0] *= UNIT / STEP;
    out[1] *= -UNIT / STEP;
    return out;
  }

  /**
   * Lowest and highest ground on a rectangle (exact: extremes lie on posts, on the border and where it crosses a line).
   * @returns {[number, number]} metres above sea
   */
  range(minX, minZ, maxX, maxZ, out = [0, 0]) {
    let lo = Infinity;
    let hi = -Infinity;
    const see = (x, z) => {
      const v = this.h(x, z);
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    };
    const xs = [minX, maxX];
    const zs = [minZ, maxZ];
    for (let k = Math.ceil((minX - this.e) / STEP); k * STEP + this.e < maxX; k++) xs.push(k * STEP + this.e);
    for (let k = Math.ceil((minZ + this.n) / STEP); k * STEP - this.n < maxZ; k++) zs.push(k * STEP - this.n);
    for (const x of xs) for (const z of zs) see(x, z);
    // the diagonals through the border: x + z = e - n + 25 k
    const c = this.e - this.n;
    for (let k = Math.ceil((minX + minZ - c) / STEP); k * STEP + c < maxX + maxZ; k++) {
      const s = k * STEP + c;
      for (const x of [minX, maxX]) if (s - x >= minZ && s - x <= maxZ) see(x, s - x);
      for (const z of [minZ, maxZ]) if (s - z >= minX && s - z <= maxX) see(s - z, z);
    }
    out[0] = lo;
    out[1] = hi;
    return out;
  }

  /**
   * Lowest and highest ground under the outline of a ring (its corners, and its edges where they cross the lattice).
   * @param {ArrayLike<number>} ring flat `[x, z, ...]`, local metres @param {number} [stride]
   * @returns {[number, number]}
   */
  ringRange(ring, stride = 2, out = [0, 0]) {
    let lo = Infinity;
    let hi = -Infinity;
    const n = ring.length;
    const ts = [];
    for (let k = 0; k < n; k += stride) {
      const q = k + stride < n ? k + stride : 0;
      const ax = ring[k];
      const az = ring[k + 1];
      const bx = ring[q];
      const bz = ring[q + 1];
      ts.length = 0;
      crossings(ax, az, bx, bz, this, ts);
      ts.push(0);
      for (const t of ts) {
        const v = this.h(ax + (bx - ax) * t, az + (bz - az) * t);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    out[0] = lo;
    out[1] = hi;
    return out;
  }

  /**
   * Make a level thing stay level on the hill: `y += base - H(x, z)` for every vertex.
   * @template {Float32Array|Float64Array|number[]} T
   * @param {T} positions local metres, changed in place
   * @param {number} base metres above sea of the thing's y = 0
   * @param {number} [from] first vertex @param {number} [to] vertex after the last @param {number} [stride] numbers per vertex, x y z first
   * @returns {T}
   */
  rigidify(positions, base, from = 0, to = Infinity, stride = 3) {
    const end = Math.min(positions.length, to * stride);
    for (let k = from * stride; k + 2 < end; k += stride) positions[k + 1] += base - this.h(positions[k], positions[k + 2]);
    return positions;
  }
}

/* --------------------------------------------------------------------------------------- tiles and patches */

/** Base64 of little-endian Uint16 numbers. */
export function packPosts(land, drop) {
  const n = land.length;
  const bytes = new Uint8Array(4 * n);
  for (let k = 0; k < n; k++) {
    bytes[2 * k] = land[k] & 255;
    bytes[2 * k + 1] = land[k] >> 8;
    bytes[2 * (n + k)] = drop[k] & 255;
    bytes[2 * (n + k) + 1] = drop[k] >> 8;
  }
  let s = '';
  for (let k = 0; k < bytes.length; k += 4096) s += String.fromCharCode.apply(null, bytes.subarray(k, k + 4096));
  return btoa(s);
}

function unpackPosts(b64, n) {
  const s = atob(b64);
  const land = new Uint16Array(n);
  const drop = new Uint16Array(n);
  for (let k = 0; k < n; k++) {
    land[k] = s.charCodeAt(2 * k) | (s.charCodeAt(2 * k + 1) << 8);
    drop[k] = s.charCodeAt(2 * (n + k)) | (s.charCodeAt(2 * (n + k) + 1) << 8);
  }
  return { land, drop };
}

/** @type {WeakMap<Object, Field>} */
const fields = new WeakMap();

/**
 * The ground of a tile, in tile-local metres (x east, z south, from the south-west corner).
 * @param {{h?: {o: number, w: number, b: string}}} tile decoded tile
 * @returns {Field|null} null without relief: the city is flat
 */
export function fieldOf(tile) {
  const p = tile && tile.h;
  if (!p || !p.b) return null;
  let f = fields.get(p);
  if (!f) {
    const { land, drop } = unpackPosts(p.b, p.w * p.w);
    f = new Field({ land, drop, w: p.w, h: p.w }, p.o * STEP, p.o * STEP);
    fields.set(p, f);
  }
  return f;
}

/**
 * A rectangle of the lattice, as `ctx.world.relief.patch()` cuts it out for a worker (typed arrays: transfer or copy them).
 * @typedef {Object} ReliefPatch
 * @property {number} e0 city east of post (0, 0), metres @property {number} n0 its north
 * @property {number} w posts per row @property {number} h rows @property {Uint16Array} land @property {Uint16Array} drop
 */

/**
 * The ground of a patch in a frame whose origin lies at city east `e`, north `n` (0, 0 = world coordinates).
 * @param {ReliefPatch|null|undefined} patch @param {number} [e] @param {number} [n]
 * @returns {Field|null}
 */
export function fieldOfPatch(patch, e = 0, n = 0) {
  return patch ? new Field(patch, patch.e0 - e, patch.n0 - n) : null;
}

/**
 * `tile.h` for the tile whose south-west corner lies at city east `e`, north `n`, out of a patch that reaches over it.
 * Posts the patch lacks repeat its border.
 * @param {ReliefPatch} patch @param {number} e @param {number} n @param {number} [size] of the tile, metres
 * @returns {{o: number, w: number, b: string}}
 */
export function tilePosts(patch, e, n, size = 250) {
  const w = Math.round(size / STEP) + 1 + 2 * MARGIN;
  const i0 = Math.round((e - patch.e0) / STEP) - MARGIN;
  const j0 = Math.round((n - patch.n0) / STEP) - MARGIN;
  const land = new Uint16Array(w * w);
  const drop = new Uint16Array(w * w);
  for (let j = 0; j < w; j++) {
    const row = Math.max(0, Math.min(patch.h - 1, j0 + j)) * patch.w;
    for (let i = 0; i < w; i++) {
      const k = row + Math.max(0, Math.min(patch.w - 1, i0 + i));
      land[j * w + i] = patch.land[k];
      drop[j * w + i] = patch.drop[k];
    }
  }
  return { o: -MARGIN, w, b: packPosts(land, drop) };
}

/**
 * Cut a rectangle out of the interleaved lattice of the whole city (`[land, drop, land, drop, ...]`).
 * @param {{e0: number, n0: number, w: number, h: number, data: Uint16Array}} grid
 * @param {number} e @param {number} n south-west corner, metres @param {number} sizeE @param {number} sizeN
 * @param {number} [margin] posts past every side
 * @returns {ReliefPatch}
 */
export function cutPatch(grid, e, n, sizeE, sizeN, margin = MARGIN) {
  const i0 = Math.floor((e - grid.e0) / STEP + 1e-6) - margin;
  const j0 = Math.floor((n - grid.n0) / STEP + 1e-6) - margin;
  const w = Math.ceil((e + sizeE - grid.e0) / STEP - 1e-6) + margin - i0 + 1;
  const h = Math.ceil((n + sizeN - grid.n0) / STEP - 1e-6) + margin - j0 + 1;
  const land = new Uint16Array(w * h);
  const drop = new Uint16Array(w * h);
  for (let j = 0; j < h; j++) {
    const row = Math.max(0, Math.min(grid.h - 1, j0 + j)) * grid.w;
    for (let i = 0; i < w; i++) {
      const k = 2 * (row + Math.max(0, Math.min(grid.w - 1, i0 + i)));
      land[j * w + i] = grid.data[k];
      drop[j * w + i] = grid.data[k + 1];
    }
  }
  return { e0: grid.e0 + i0 * STEP, n0: grid.n0 + j0 * STEP, w, h, land, drop };
}

/**
 * Decode `relief.vwz` (docs/design/relief.md §4.2; the residual of a planar predictor, zigzag, low bytes first, then high bytes).
 * @param {{v: number, e0: number, n0: number, step: number, w: number, h: number, unit: number, land: string, drop: string}} file
 * @returns {{e0: number, n0: number, w: number, h: number, data: Uint16Array}} `data` interleaved: land, drop
 */
export function decodeRelief(file) {
  if (!file || file.v !== 1) throw new Error(`relief: unknown version ${file && file.v}`);
  if (file.step !== STEP || file.unit !== UNIT) throw new Error(`relief: step ${file.step}, unit ${file.unit} are not the ones of the code`);
  const { w, h } = file;
  const n = w * h;
  const data = new Uint16Array(2 * n);
  for (let c = 0; c < 2; c++) {
    const s = atob(c ? file.drop : file.land);
    if (s.length !== 2 * n) throw new Error(`relief: channel ${c} has ${s.length} bytes, not ${2 * n}`);
    for (let k = 0; k < n; k++) {
      const z = s.charCodeAt(k) | (s.charCodeAt(n + k) << 8);
      const r = z & 1 ? -((z + 1) >> 1) : z >> 1;
      const i = k % w;
      const o = 2 * k + c;
      const west = i ? data[o - 2] : 0;
      data[o] = r + (k < w ? west : i ? west + data[o - 2 * w] - data[o - 2 * w - 2] : data[o - 2 * w]);
    }
  }
  return { e0: file.e0, n0: file.n0, w, h, data };
}

/* ----------------------------------------------------------------------------------------------- cutting */

/**
 * Where a segment crosses the lattice: parameters 0 < t < 1, appended to `out` in ascending order. For everything drawn along a
 * line (kerbs, rails, fences, wires on the ground): put a vertex at each.
 * @param {{e: number, n: number}|null} [field] frame of the lattice; without it lines at multiples of 25 m
 */
export function crossings(ax, az, bx, bz, field, out = []) {
  const from = out.length;
  const e = field ? field.e : 0;
  const n = field ? field.n : 0;
  for (let f = 0; f < 3; f++) {
    // in steps from post (0, 0), so that a line lies at every whole number
    const a = (f === 0 ? ax - e : f === 1 ? az + n : ax + az - e + n) / STEP;
    const b = (f === 0 ? bx - e : f === 1 ? bz + n : bx + bz - e + n) / STEP;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const eps = ON_LINE / STEP;
    for (let k = Math.ceil(lo + eps); k < hi - eps; k++) out.push((k - a) / (b - a));
  }
  if (out.length - from > 1) {
    const own = out.splice(from).sort((p, q) => p - q);
    for (const t of own) if (out.length === from || t - out[out.length - 1] > 1e-7) out.push(t);
  }
  return out;
}

/**
 * Cut a triangle soup along the lattice (`clipTrianglesByLevels`, watertight). Everything in the soup is interpolated.
 * @param {number[]} verts `stride` numbers per vertex, three vertices per triangle @param {number} stride
 * @param {number} cx index of x in a vertex @param {number} cz index of z (south)
 * @param {{e: number, n: number}|null} [field]
 * @returns {number[]} the input when nothing crossed a line
 */
export function cutSoup(verts, stride, cx, cz, field) {
  const e = field ? field.e : 0;
  const n = field ? field.n : 0;
  let out = clipTrianglesByLevels(verts, stride, cx, levelsOf(verts, stride, cx, e));
  out = clipTrianglesByLevels(out, stride, cz, levelsOf(out, stride, cz, -n));
  // the diagonal needs its own component: x + z, taken off again afterwards
  const S = stride + 1;
  const wide = new Array((out.length / stride) * S);
  for (let i = 0, o = 0; i < out.length; i += stride) {
    for (let c = 0; c < stride; c++) wide[o++] = out[i + c];
    wide[o++] = out[i + cx] + out[i + cz];
  }
  const cutUp = clipTrianglesByLevels(wide, S, stride, levelsOf(wide, S, stride, e - n));
  if (cutUp === wide) return out;
  out = new Array((cutUp.length / S) * stride);
  for (let i = 0, o = 0; i < cutUp.length; i += S) for (let c = 0; c < stride; c++) out[o++] = cutUp[i + c];
  return out;
}

function levelsOf(v, S, c, origin) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = c; i < v.length; i += S) {
    if (v[i] < lo) lo = v[i];
    if (v[i] > hi) hi = v[i];
  }
  const out = [];
  for (let k = Math.floor((lo - origin) / STEP) + 1; k * STEP + origin < hi - 1e-9; k++) out.push(k * STEP + origin);
  return out;
}

/**
 * Cut a finished mesh along the lattice, so that every triangle lies in one plane of the ground. Vertices are kept and new ones
 * appended; two triangles that shared an edge share the new vertices on it, and edges with equal ends get equal points, so
 * nothing opens. Whole-number attributes (codes, bytes) are interpolated and rounded.
 *
 * Dear for big flat polygons (relief.md §4.6 a: three times the triangles of a cut before triangulation); right for paint,
 * kerbs, rails, pads and everything narrow.
 * @template {{attributes: Object<string, ArrayBufferView>, index: Uint16Array|Uint32Array|null}} M
 * @param {M|null} mesh as `MeshBuf.finish()` gives it (`position` in local metres, any item sizes); not changed
 * @param {Field|null} [field] null: the mesh comes back as it is
 * @returns {M|null} the same mesh when nothing crossed a line
 */
export function cut(mesh, field) {
  if (!mesh || !field || !mesh.attributes || !mesh.attributes.position) return mesh;
  const pos = mesh.attributes.position;
  const had = pos.length / 3;
  const src = mesh.index;
  const corners = src ? src.length : had;
  const e = field.e;
  const n = field.n;
  // In steps from post (0, 0): the lines are the whole numbers of these three.
  const coord = (P, v, f) => (f === 0 ? P[3 * v] - e : f === 1 ? P[3 * v + 2] + n : P[3 * v] + P[3 * v + 2] - e + n) / STEP;
  const eps = ON_LINE / STEP;

  let P = null; // Float64 while cutting: x y z of all vertices, only made when something is cut
  let from = null; // new vertex v = mix(from[3k], from[3k+1], from[3k+2]), k = v - had
  let count = had;
  const seen = new Map();
  const outIndex = [];
  let changed = false;

  const start = () => {
    changed = true;
    P = Array.from(pos);
    from = [];
  };
  /** Vertex where edge p-q crosses whole number L of family f; the same one for both triangles of the edge. */
  const between = (p, q, f, L) => {
    const a = p < q ? p : q;
    const b = p < q ? q : p;
    const key = (a * 4194304 + b) * 3 + f;
    const old = seen.get(key);
    if (old !== undefined) return old;
    // from the lower end, so that another edge with the same ends gets the same point
    const cp = coord(P, p, f);
    const cq = coord(P, q, f);
    const lo = cp < cq ? p : q;
    const hi = cp < cq ? q : p;
    const t = (L - Math.min(cp, cq)) / Math.abs(cq - cp);
    const x = P[3 * lo] + (P[3 * hi] - P[3 * lo]) * t;
    const y = P[3 * lo + 1] + (P[3 * hi + 1] - P[3 * lo + 1]) * t;
    const z = P[3 * lo + 2] + (P[3 * hi + 2] - P[3 * lo + 2]) * t;
    P.push(f === 0 ? L * STEP + e : x, y, f === 1 ? L * STEP - n : f === 2 ? L * STEP + e - n - x : z);
    from.push(lo, hi, t);
    seen.set(key, count);
    return count++;
  };

  let polys = [];
  let next = [];
  for (let i = 0; i < corners; i += 3) {
    const a = src ? src[i] : i;
    const b = src ? src[i + 1] : i + 1;
    const c = src ? src[i + 2] : i + 2;
    // the two triangles of a flat quad (a b c, a c d: what `quad()` of the builders writes) are cut as one polygon
    const d = src && src[i + 3] === a && src[i + 4] === c && flatQuad(pos, a, b, c, src[i + 5]) ? src[i + 5] : -1;
    let whole = true;
    for (let f = 0; f < 3 && whole; f++) {
      const ca = coord(pos, a, f);
      const cb = coord(pos, b, f);
      const cc = coord(pos, c, f);
      const cd = d < 0 ? ca : coord(pos, d, f);
      const lo = Math.min(ca, cb, cc, cd);
      if (Math.ceil(lo + eps) < Math.max(ca, cb, cc, cd) - eps) whole = false;
    }
    if (d >= 0) i += 3;
    if (whole) {
      outIndex.push(a, b, c);
      if (d >= 0) outIndex.push(a, c, d);
      continue;
    }
    if (!changed) start();
    polys.length = 0;
    polys.push(d < 0 ? [a, b, c] : [a, b, c, d]);
    for (let f = 0; f < 3; f++) {
      next.length = 0;
      for (let rest of polys) {
        for (;;) {
          let lo = Infinity;
          let hi = -Infinity;
          for (const v of rest) {
            const s = coord(P, v, f);
            if (s < lo) lo = s;
            if (s > hi) hi = s;
          }
          const L = Math.ceil(lo + eps);
          if (!(L < hi - eps)) break;
          const below = [];
          const above = [];
          for (let k = 0; k < rest.length; k++) {
            const p = rest[k];
            const q = rest[k + 1 < rest.length ? k + 1 : 0];
            const sp = coord(P, p, f) - L;
            const sq = coord(P, q, f) - L;
            if (sp <= eps) below.push(p);
            if (sp >= -eps) above.push(p);
            if ((sp < -eps && sq > eps) || (sp > eps && sq < -eps)) {
              const m = between(p, q, f, L);
              below.push(m);
              above.push(m);
            }
          }
          if (below.length > 2) next.push(below);
          if (above.length < 3) {
            rest = null;
            break;
          }
          rest = above;
        }
        if (rest) next.push(rest);
      }
      const t = polys;
      polys = next;
      next = t;
    }
    for (const poly of polys) fan(poly, P, outIndex);
  }
  if (!changed) return mesh;

  const attributes = {};
  for (const name in mesh.attributes) {
    const a = mesh.attributes[name];
    const size = Math.round(a.length / had);
    const out = new a.constructor(count * size);
    out.set(a);
    if (name === 'position') {
      for (let k = 3 * had; k < 3 * count; k++) out[k] = P[k];
    } else {
      const whole = !(a instanceof Float32Array || a instanceof Float64Array);
      // in order: a cut may start from a vertex another cut made
      for (let k = 0, v = had; v < count; v++, k += 3) {
        const p = from[k] * size;
        const q = from[k + 1] * size;
        const t = from[k + 2];
        for (let c = 0; c < size; c++) {
          const x = out[p + c] + (out[q + c] - out[p + c]) * t;
          out[v * size + c] = whole ? Math.round(x) : x;
        }
      }
    }
    attributes[name] = out;
  }
  const index = count < 65536 ? new Uint16Array(outIndex) : new Uint32Array(outIndex);
  return { ...mesh, attributes, index, count, triangles: outIndex.length / 3 };
}

/** Is a-b-c-d a convex quad in one plane (to a millimetre)? */
function flatQuad(P, a, b, c, d) {
  const at = [a, b, c, d];
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let k = 0; k < 4; k++) {
    const p = 3 * at[k];
    const q = 3 * at[(k + 1) & 3];
    const r = 3 * at[(k + 2) & 3];
    const ux = P[q] - P[p];
    const uy = P[q + 1] - P[p + 1];
    const uz = P[q + 2] - P[p + 2];
    const vx = P[r] - P[q];
    const vy = P[r + 1] - P[q + 1];
    const vz = P[r + 2] - P[q + 2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    if (k === 0) {
      nx = x;
      ny = y;
      nz = z;
      const o = 3 * d;
      const off = nx * (P[o] - P[p]) + ny * (P[o + 1] - P[p + 1]) + nz * (P[o + 2] - P[p + 2]);
      if (!(Math.abs(off) <= 1e-3 * Math.hypot(nx, ny, nz))) return false;
    } else if (!(nx * x + ny * y + nz * z > 0)) return false;
  }
  return true;
}

/** A convex polygon as a fan around the corner that gives the fattest thinnest triangle (corners may lie on a straight edge). */
function fan(poly, P, out) {
  const n = poly.length;
  if (n === 3) {
    out.push(poly[0], poly[1], poly[2]);
    return;
  }
  let best = 0;
  let bestArea = -1;
  for (let s = 0; s < n; s++) {
    let least = Infinity;
    for (let k = 1; k + 1 < n; k++) least = Math.min(least, area2(P, poly[s], poly[(s + k) % n], poly[(s + k + 1) % n]));
    if (least > bestArea) {
      bestArea = least;
      best = s;
    }
  }
  for (let k = 1; k + 1 < n; k++) out.push(poly[best], poly[(best + k) % n], poly[(best + k + 1) % n]);
}

/** Squared double area of a triangle in space (kerb faces stand upright). */
function area2(P, a, b, c) {
  const ux = P[3 * b] - P[3 * a];
  const uy = P[3 * b + 1] - P[3 * a + 1];
  const uz = P[3 * b + 2] - P[3 * a + 2];
  const vx = P[3 * c] - P[3 * a];
  const vy = P[3 * c + 1] - P[3 * a + 1];
  const vz = P[3 * c + 2] - P[3 * a + 2];
  const x = uy * vz - uz * vy;
  const y = uz * vx - ux * vz;
  const z = ux * vy - uy * vx;
  return x * x + y * y + z * z;
}

/* ----------------------------------------------------------------------------------------------- houses */

/** Up to this difference of the ground under a house its ground floor takes it up and no plinth is needed, metres. */
export const LEVEL_ENOUGH = 0.6;
/** How far a plinth goes on below the lowest ground, metres. */
export const PLINTH_FOOT = 0.3;

/**
 * Where a house stands (relief.md §4.6 c).
 * @param {Object} tile decoded tile
 * @param {{p: ArrayLike<number>[]}} b building of the tile (`p[0]` = outer ring, centimetres east, north of the tile's corner)
 * @returns {{base: number, lo: number, hi: number, foot: number, plinth: boolean}|null} metres above sea of its y = 0, of the lowest
 *   and highest ground at its outline; `foot` = y (level frame) its walls must reach down to; `plinth` false when the ground
 *   floor can take the slope up. Null in a flat city
 */
export function buildingBase(tile, b) {
  const field = fieldOf(tile);
  if (!field) return null;
  const ring = b.p[0];
  const xz = new Float64Array(ring.length);
  for (let k = 0; k < ring.length; k += 2) {
    xz[k] = ring[k] / 100;
    xz[k + 1] = -ring[k + 1] / 100;
  }
  const [lo, hi] = field.ringRange(xz);
  const plinth = hi - lo > LEVEL_ENOUGH;
  const base = plinth ? hi - LEVEL_ENOUGH : lo;
  return { base, lo, hi, foot: lo - base - PLINTH_FOOT, plinth };
}

/* ------------------------------------------------------------------------------------ table for culling */

/** Posts along a side of a cell of the range table (250 m). */
export const CELL = 10;

/**
 * What the culling has to know about every 250 m of the lattice: lowest and highest ground, steepest slope (metres per metre),
 * greatest drop to the water. `near` holds the same over the cell and its eight neighbours.
 * @param {{w: number, h: number, data: Uint16Array}} grid
 * @returns {{cols: number, rows: number, own: Float32Array, near: Float32Array, lo: number, hi: number}} four numbers a cell
 */
export function reliefTable(grid) {
  const { w, h, data } = grid;
  const cols = Math.ceil((w - 1) / CELL);
  const rows = Math.ceil((h - 1) / CELL);
  const own = new Float32Array(4 * cols * rows);
  let least = Infinity;
  let most = -Infinity;
  for (let cj = 0; cj < rows; cj++) {
    for (let ci = 0; ci < cols; ci++) {
      let lo = Infinity;
      let hi = -Infinity;
      let steep = 0;
      let deep = 0;
      const i1 = Math.min(w - 1, (ci + 1) * CELL);
      const j1 = Math.min(h - 1, (cj + 1) * CELL);
      for (let j = cj * CELL; j <= j1; j++) {
        for (let i = ci * CELL; i <= i1; i++) {
          const k = 2 * (j * w + i);
          const a = data[k];
          if (a < lo) lo = a;
          if (a > hi) hi = a;
          if (data[k + 1] > deep) deep = data[k + 1];
          if (i === i1 || j === j1) continue;
          const b = data[k + 2];
          const c = data[k + 2 * w];
          const d = data[k + 2 * w + 2];
          steep = Math.max(steep, (b - a) * (b - a) + (d - b) * (d - b), (d - c) * (d - c) + (c - a) * (c - a));
        }
      }
      const o = 4 * (cj * cols + ci);
      own[o] = lo * UNIT;
      own[o + 1] = hi * UNIT;
      own[o + 2] = (Math.sqrt(steep) * UNIT) / STEP;
      own[o + 3] = deep * UNIT;
      least = Math.min(least, own[o]);
      most = Math.max(most, own[o + 1]);
    }
  }
  const near = own.slice();
  for (let cj = 0; cj < rows; cj++) {
    for (let ci = 0; ci < cols; ci++) {
      const o = 4 * (cj * cols + ci);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (ci + di < 0 || ci + di >= cols || cj + dj < 0 || cj + dj >= rows) continue;
          const q = o + 4 * (dj * cols + di);
          near[o] = Math.min(near[o], own[q]);
          for (let c = 1; c < 4; c++) near[o + c] = Math.max(near[o + c], own[q + c]);
        }
      }
    }
  }
  return { cols, rows, own, near, lo: least, hi: most };
}
