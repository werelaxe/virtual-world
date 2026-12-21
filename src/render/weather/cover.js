/**
 * The cover map: a small picture of the city from above, centred on the camera, that the weather shaders read.
 *
 * One texel per square metre over 256 x 256 m. For every cell it holds, from `ctx.world.ground`:
 * - the height of the topmost surface (roof, bridge deck, pavement, water): rain and snow stop there, so
 *   nothing falls under a bridge span, inside an arch or through a roof, and the ground under such cover
 *   stays dry; reflections in wet ground are cut by the same heights (the houses across the street);
 * - whether the ground is raised land or roadway: bilinear filtering turns that into a band along every
 *   kerb, where the gutter puddles stand;
 * - whether the ground is water.
 *
 * The texture is addressed toroidally (`uv = world.xz / 256`, repeat wrapping), so moving the camera only
 * costs the newly uncovered rows; cells are refreshed nearest first, a bounded number per frame.
 *
 * Texel layout (RGBA8): R height in steps of 0.5 m from -8 m (linear filtering is meaningful); B the rest of
 * the height (exact to 2 mm, for `texelFetch`); G 255 on raised land and under roofs, 0 on roadway, bridge decks
 * and water; A 0 unknown, 127 water, 255 known. GLSL helpers: `#include <vw_weather_cover>`.
 *
 * A second texture of the same window, the kerb map (`uWxKerb`, `#include <vw_weather_kerb>`), holds distances in
 * metres (0.1 m steps, up to 25.5 m), from an exact Euclidean distance transform of the map: R from the roadway
 * to the nearest raised land (the kerb seen from the road), G from raised land to the nearest roadway or deck (the
 * kerb seen from the pavement), B from the open ground to the nearest house or water (the far edge of a
 * pavement). The winter ground lays its wheel tracks, kerb heaps and trodden ways by these distances instead of
 * by any direction, so they follow every kerb, bend round the corners of a junction and never jump where two
 * ground polygons meet. It is recomputed a few times a second while cells change.
 */
import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector4 } from 'three';
import { defineChunk } from '../../core/shader.js';

/** Texels along one side. */
export const COVER_SIZE = 256;
/** Metres per texel. */
export const COVER_CELL = 1;
const H_MIN = -8;
const H_STEP = 0.5;
/** Kerb map: metres per step of a byte. */
export const KERB_STEP = 0.1;
/** The kerb map is recomputed at most this often while cells change, milliseconds. */
const KERB_EVERY = 300;
const INF = 1e10;

/** Encode a height into the R and B bytes. @returns {number} R * 256 + B */
export function encodeHeight(h) {
  const v = Math.min(254.49, Math.max(0, (h - H_MIN) / H_STEP));
  const r = Math.round(v);
  const b = Math.round((v - r + 0.5) * 255);
  return r * 256 + b;
}

/** Decode what `encodeHeight` packed. */
export function decodeHeight(r, b) {
  return (r + b / 255 - 0.5) * H_STEP + H_MIN;
}

defineChunk(
  'vw_weather_cover',
  /* glsl */ `
uniform sampler2D uWxCover;
uniform vec4 uWxCoverInfo; // x: 1 / (size * cell), y z: world x, z of the centre, w: radius known, metres
// 1 inside the known part of the map, fading to 0 over its last metres.
float wxCoverValid(vec2 xz) {
  vec2 d = abs(xz - uWxCoverInfo.yz);
  return 1.0 - smoothstep(uWxCoverInfo.w - 6.0, uWxCoverInfo.w, max(d.x, d.y));
}
// Bilinear sample: r coarse top height (use wxCoverHeight), g land 1 / roadway 0, a known.
vec4 wxCoverSample(vec2 xz) {
  return texture2D(uWxCover, xz * uWxCoverInfo.x);
}
float wxCoverHeight(vec4 c) {
  return c.r * ${(255 * H_STEP).toFixed(1)} + ${H_MIN.toFixed(1)};
}
// Exact texel: xyz = top height (m), land flag, water flag; w = known.
vec4 wxCoverFetch(vec2 xz) {
  vec2 c = mod(floor(xz / ${COVER_CELL.toFixed(1)}), ${COVER_SIZE.toFixed(1)});
  vec4 t = texelFetch(uWxCover, ivec2(c), 0);
  float h = (t.r * 255.0 + t.b - 0.5) * ${H_STEP.toFixed(1)} + ${H_MIN.toFixed(1)};
  return vec4(h, step(0.5, t.g), step(0.25, t.a) * (1.0 - step(0.75, t.a)), step(0.25, t.a));
}
`,
);

defineChunk(
  'vw_weather_kerb',
  /* glsl */ `
uniform sampler2D uWxKerb;
// Distances (m) at a world point, bilinear over the cells: x from the roadway to the kerb, y from the pavement to
// the kerb, z from open ground to the nearest house front or water. 0 inside what they are measured to; up to 25 m.
vec3 wxKerbDist(vec2 xz) {
  return max(textureLod(uWxKerb, xz * uWxCoverInfo.x, 0.0).rgb * ${(255 * KERB_STEP).toFixed(1)} - 0.5, 0.0);
}
`,
);

/**
 * Exact squared Euclidean distance transform of one line (Felzenszwalb and Huttenlocher): `f` holds 0 at the
 * seeds and INF elsewhere (or the squared distances of an earlier pass); the result is written to `d`.
 * @param {Float32Array} f @param {Float32Array} d @param {number} n @param {Int32Array} v @param {Float32Array} z
 */
export function edt1d(f, d, n, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k] && k > 0) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    if (s <= z[k]) {
      // k == 0: the new parabola is lower everywhere it matters
      v[0] = q;
      z[0] = -INF;
      z[1] = INF;
      continue;
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const t = q - v[k];
    d[q] = t * t + f[v[k]];
  }
}

/**
 * Squared Euclidean distance transform of an n x n grid in place (rows, then columns).
 * @param {Float32Array} g n * n, 0 at the seeds, INF elsewhere
 * @param {number} n
 * @param {{f: Float32Array, d: Float32Array, v: Int32Array, z: Float32Array}} tmp scratch of n (+1) entries
 */
export function edt2d(g, n, tmp) {
  const { f, d, v, z } = tmp;
  for (let r = 0; r < n; r++) {
    const o = r * n;
    let any = false;
    for (let c = 0; c < n; c++) {
      f[c] = g[o + c];
      if (f[c] < INF) any = true;
    }
    if (!any) continue;
    edt1d(f, d, n, v, z);
    for (let c = 0; c < n; c++) g[o + c] = d[c];
  }
  for (let c = 0; c < n; c++) {
    for (let r = 0; r < n; r++) f[r] = g[r * n + c];
    edt1d(f, d, n, v, z);
    for (let r = 0; r < n; r++) g[r * n + c] = d[r];
  }
}

// Offsets of the cells of the window, nearest first (built once).
let ORDER = null;
function buildOrder() {
  const N = COVER_SIZE;
  const half = N / 2;
  const n = N * N;
  const key = new Float64Array(n);
  let k = 0;
  for (let dz = -half; dz < half; dz++) {
    for (let dx = -half; dx < half; dx++) {
      // distance in the high digits, the packed offset in the low ones
      const d = Math.max(Math.abs(dx + 0.5), Math.abs(dz + 0.5));
      key[k++] = Math.floor(d * 2) * 65536 + (dz + half) * N + (dx + half);
    }
  }
  key.sort();
  const dx = new Int16Array(n);
  const dz = new Int16Array(n);
  const ring = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const packed = key[i] % 65536;
    dx[i] = (packed % N) - half;
    dz[i] = Math.floor(packed / N) - half;
    ring[i] = Math.floor(key[i] / 65536) / 2;
  }
  return { dx, dz, ring };
}

export class CoverMap {
  /** @param {import('../../core/engine.js').Ctx} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    const N = COVER_SIZE;
    this.data = new Uint8Array(N * N * 4);
    this.texture = new DataTexture(this.data, N, N, RGBAFormat, UnsignedByteType);
    this.texture.name = 'weather-cover';
    this.texture.magFilter = LinearFilter;
    this.texture.minFilter = LinearFilter;
    this.texture.wrapS = RepeatWrapping;
    this.texture.wrapT = RepeatWrapping;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
    /** `uWxCoverInfo`. */
    this.info = new Vector4(1 / (N * COVER_CELL), 0, 0, 0);
    // the kerb map (see the header); 255 = far from everything until it is first computed
    this.kerbData = new Uint8Array(N * N * 4).fill(255);
    this.kerb = new DataTexture(this.kerbData, N, N, RGBAFormat, UnsignedByteType);
    this.kerb.name = 'weather-kerb';
    this.kerb.magFilter = LinearFilter;
    this.kerb.minFilter = LinearFilter;
    this.kerb.wrapS = RepeatWrapping;
    this.kerb.wrapT = RepeatWrapping;
    this.kerb.generateMipmaps = false;
    this.kerb.needsUpdate = true;
    this.uniforms = { uWxCover: { value: this.texture }, uWxCoverInfo: { value: this.info }, uWxKerb: { value: this.kerb } };
    /** Surface type of every cell (see `surfaceAt`): 0 unknown, 1 land, 2 roadway, 3 water, 4 deck, 5 roof. */
    this._type = new Uint8Array(N * N);
    this._kerbDirty = false;
    this._kerbAt = -1e9;
    /** Times the kerb map was computed. */
    this.kerbBuilds = 0;
    this._grids = null;
    this._cellX = new Int16Array(N * N).fill(-32768);
    this._cellZ = new Int16Array(N * N).fill(-32768);
    this._stamp = new Uint16Array(N * N);
    this._version = 1;
    this._storeVersion = -1;
    /** Count of `invalidateRect` calls, and the count the last `update` saw. */
    this._events = 0;
    this._eventsSeen = 0;
    this._cx = 1e9;
    this._cz = 1e9;
    this._scan = N * N;
    /** Radius around the camera (cells) inside which every cell is addressed correctly. */
    this._valid = 0;
    /** True while cells are waiting to be refreshed. */
    this.pending = false;
    /** Cells sampled by the last `update`. */
    this.sampled = 0;
    if (!ORDER) ORDER = buildOrder();
  }

  /** Forget everything (teleport far away, or the ground data changed wholesale). */
  invalidate() {
    this._version = (this._version % 65535) + 1;
    this._scan = 0;
    this.pending = true;
  }

  /**
   * Forget the cells of a world rectangle (a tile came or went there). Cheaper than `invalidate`: only those
   * cells are sampled again, the rest of the map stays.
   * @param {number} x0 @param {number} z0 @param {number} x1 @param {number} z1 world metres
   */
  invalidateRect(x0, z0, x1, z1) {
    this._events++;
    if (this._cx > 1e8) return;
    const N = COVER_SIZE;
    const half = N / 2;
    const ix0 = Math.max(Math.floor(x0 / COVER_CELL), this._cx - half);
    const ix1 = Math.min(Math.ceil(x1 / COVER_CELL), this._cx + half);
    const iz0 = Math.max(Math.floor(z0 / COVER_CELL), this._cz - half);
    const iz1 = Math.min(Math.ceil(z1 / COVER_CELL), this._cz + half);
    if (ix1 < ix0 || iz1 < iz0) return;
    const stamp = this._stamp;
    for (let iz = iz0; iz <= iz1; iz++) {
      const row = (((iz % N) + N) % N) * N;
      for (let ix = ix0; ix <= ix1; ix++) stamp[(((ix % N) + N) % N) + row] = 0;
    }
    this._scan = 0;
    this.pending = true;
  }

  /**
   * Refresh stale cells around a point, nearest first.
   * @param {number} x world @param {number} z world
   * @param {number} budget most cells to sample in this call
   */
  update(x, z, budget) {
    const ground = this.ctx.world.ground;
    this.sampled = 0;
    if (!ground || typeof ground.surfaceAt !== 'function') return;
    const N = COVER_SIZE;
    const half = N / 2;
    const cx = Math.floor(x / COVER_CELL);
    const cz = Math.floor(z / COVER_CELL);
    const store = ground.store;
    const sv = store ? store.version : 0;
    if (sv !== this._storeVersion) {
      // The ground data changed. Tile events name the place (`invalidateRect`); without one the heights may
      // have changed anywhere. Addresses stay right either way.
      this._storeVersion = sv;
      if (this._events === this._eventsSeen) this.invalidate();
    }
    this._eventsSeen = this._events;
    if (cx !== this._cx || cz !== this._cz) {
      const moved = Math.max(Math.abs(cx - this._cx), Math.abs(cz - this._cz));
      this._valid = Math.max(0, this._valid - moved);
      this._cx = cx;
      this._cz = cz;
      this._scan = 0;
      this.pending = true;
    }
    this.info.y = (cx + 0.5) * COVER_CELL;
    this.info.z = (cz + 0.5) * COVER_CELL;
    if (!this.pending) return;

    const { dx, dz, ring } = ORDER;
    const data = this.data;
    const cellX = this._cellX;
    const cellZ = this._cellZ;
    const stamp = this._stamp;
    const version = this._version;
    const waterLevel = this.ctx.city.waterLevel;
    const total = N * N;
    let scan = this._scan;
    let done = 0;
    let checks = 0;
    while (scan < total && done < budget && checks < 24000) {
      const ix = cx + dx[scan];
      const iz = cz + dz[scan];
      const idx = (((ix % N) + N) % N) + (((iz % N) + N) % N) * N;
      scan++;
      checks++;
      if (cellX[idx] === ix && cellZ[idx] === iz && stamp[idx] === version) continue;
      const wx = (ix + 0.5) * COVER_CELL;
      const wz = (iz + 0.5) * COVER_CELL;
      // The topmost surface: a roof, a deck, the ground. Under a roof or a deck the street below is never seen
      // wet from the sky, so its kind does not matter.
      const s = ground.surfaceAt(wx, wz);
      const loaded = s.loaded;
      const water = s.type === 'water';
      // raised ground beside the roadway: a pavement, a square, a lawn, or a house standing right on the street
      const land = s.type === 'land' || s.type === 'roof';
      let top = s.y;
      if (water && top < waterLevel) top = waterLevel;
      const enc = encodeHeight(top);
      const o = idx * 4;
      data[o] = enc >> 8;
      data[o + 1] = land ? 255 : 0;
      data[o + 2] = enc & 255;
      data[o + 3] = !loaded ? 0 : water ? 127 : 255;
      const t = s.type;
      this._type[idx] = !loaded ? 0 : t === 'land' ? 1 : t === 'road' ? 2 : water ? 3 : t === 'deck' ? 4 : t === 'roof' ? 5 : 0;
      cellX[idx] = ix;
      cellZ[idx] = iz;
      stamp[idx] = version;
      done++;
    }
    this._scan = scan;
    if (scan >= total) {
      this.pending = false;
      this._valid = half - 1;
    } else {
      this._valid = Math.max(this._valid, ring[scan] - 1);
    }
    this.info.w = Math.max(0, this._valid) * COVER_CELL;
    this.sampled = done;
    if (done > 0) {
      this.texture.needsUpdate = true;
      this._kerbDirty = true;
    }
    if (this._kerbDirty) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (!this.pending || now - this._kerbAt >= KERB_EVERY) {
        this._kerbAt = now;
        this.buildKerb();
      }
    }
  }

  /**
   * Compute the kerb map (see the header) over the whole window from the cells known now.
   */
  buildKerb() {
    const N = COVER_SIZE;
    const half = N / 2;
    const NN = N * N;
    if (!this._grids) {
      this._grids = {
        road: new Float32Array(NN),
        pave: new Float32Array(NN),
        edge: new Float32Array(NN),
        tmp: { f: new Float32Array(N), d: new Float32Array(N), v: new Int32Array(N), z: new Float32Array(N + 1) },
      };
    }
    const { road, pave, edge, tmp } = this._grids;
    const cx = this._cx;
    const cz = this._cz;
    const cellX = this._cellX;
    const cellZ = this._cellZ;
    const stamp = this._stamp;
    const version = this._version;
    const type = this._type;
    // logical grid: (lx, lz) is the world cell (cx - half + lx, cz - half + lz)
    for (let lz = 0; lz < N; lz++) {
      const iz = cz - half + lz;
      const row = (((iz % N) + N) % N) * N;
      for (let lx = 0; lx < N; lx++) {
        const ix = cx - half + lx;
        const idx = (((ix % N) + N) % N) + row;
        const li = lx + lz * N;
        const t = cellX[idx] === ix && cellZ[idx] === iz && stamp[idx] === version ? type[idx] : 0;
        road[li] = t === 1 || t === 5 ? 0 : INF; // seeds of the distance from the roadway: raised land, houses
        pave[li] = t === 2 || t === 4 ? 0 : INF; // from the pavement: roadway and decks
        edge[li] = t === 3 || t === 5 ? 0 : INF; // from open ground: houses and water
      }
    }
    edt2d(road, N, tmp);
    edt2d(pave, N, tmp);
    edt2d(edge, N, tmp);
    const out = this.kerbData;
    const k = 1 / KERB_STEP;
    for (let lz = 0; lz < N; lz++) {
      const iz = cz - half + lz;
      const row = (((iz % N) + N) % N) * N;
      for (let lx = 0; lx < N; lx++) {
        const ix = cx - half + lx;
        const o = ((((ix % N) + N) % N) + row) * 4;
        const li = lx + lz * N;
        out[o] = Math.min(255, Math.round(Math.sqrt(road[li]) * k));
        out[o + 1] = Math.min(255, Math.round(Math.sqrt(pave[li]) * k));
        out[o + 2] = Math.min(255, Math.round(Math.sqrt(edge[li]) * k));
        out[o + 3] = 255;
      }
    }
    this.kerb.needsUpdate = true;
    this._kerbDirty = false;
    this.kerbBuilds++;
  }

  /**
   * True when something is overhead at a world point: a bridge deck, an arch, a roof.
   * Asks the ground directly, so it is exact and works before the map is filled.
   * @param {number} x @param {number} y @param {number} z
   * @param {number} [clearance] how far above `y` the cover must be, metres
   */
  coveredAt(x, y, z, clearance = 0.4) {
    const ground = this.ctx.world.ground;
    if (!ground) return false;
    return ground.heightAt(x, z) > y + clearance;
  }

  dispose() {
    this.texture.dispose();
    this.kerb.dispose();
  }
}
