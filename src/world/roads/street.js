/**
 * Everything that lies flat on the ground of a street, for one tile, as ONE decal mesh (DOM-free: runs in a
 * worker and in node): kerb stones (dropped at the crossings, see ramps.js) and gutters, the paved bed and the
 * rails of tram tracks (ballast and plain rails where a track leaves the roadway), points, painted markings
 * (lane and centre lines, zebras, stop lines, arrows, the letter of a bus lane, give-way triangles, yellow boxes,
 * yellow kerb lines, warning signs painted before crossings, parking bays, the zigzag of a stop, speed bumps),
 * wheel tracks and the oil band of each lane, tactile paving, manhole covers, hatches, storm gratings (also at
 * the low point beside every dropped kerb), oil stains, the grime along kerbs and at the foot of the walls.
 *
 * All of it is derived from the baked data (docs/data-format.md): `ways` (class, lanes, width, one-way),
 * `rails`, `props` (`crossing`, `signal`, `stop`, `bump`, `manhole`), the kerb lines of the land, and from the
 * numbers of docs/style/street.md 9.2 - 9.7. Everything random is seeded from OSM ids and the tile key.
 *
 * Vertex layout (tile-local metres, x east, y up, z south): `position` Float32 x3, `normal` Int8 x3, `color`
 * Uint8 x3 (linear), `uv` Float32 x2 (pattern coordinates, see `DECAL`), `aGround` Uint8 x4: x = `DECAL` type,
 * y = variant, z = wear 0..255, w = seed. Triangles are sorted by decal level (bed and kerbs, paint, things set
 * into the road, stains), so the single mesh draws in the right order without writing depth.
 *
 * In a city with hills (`tile.h`) the finished mesh is cut along the lattice of the relief, exactly as the ground is
 * (geom/terrain.js): paint, kerb tops and rails lie in the planes of the ground under them.
 */
import { closestOnPolyline, distSqToSegment, pointInRing } from '../../core/geo.js';
import { hashFloat, rng } from '../../core/rng.js';
import { hexToRgb, srgbToLinearByte, KERB_COLOR } from '../palette.js';
import { buildPolyGrid, classify } from '../geom/grid.js';
import { pointInRings } from '../geom/poly.js';
import { kerbLines } from '../geom/terrain.js';
import { offsetPolyline } from '../geom/offset.js';
import { deckProfile } from '../bridges.js';
import { cut, fieldOf } from '../relief/field.js';
import { isDrivable, wayTier, angleByte } from './surfaces.js';
import { tileCrossings, tileRamps, rampHeight, rampBoxes, densifyNearRamps, segmentSteps, RAMP_STRIDE, RAMP_FLARE } from './ramps.js';

import { laneLayout } from './lanes.js';
import { tileWells, wellIslands } from './wells.js';
import { LANE_WIDTH } from '../../sim/nav/const.js';

export { offsetPolyline };

/**
 * Decal types of `aGround.x`, with the meaning of `uv` and of the variant `aGround.y`.
 * @enum {number}
 */
export const DECAL = Object.freeze({
  /**
   * Top of the kerb stones. uv: metres along, 0 (roadway edge) .. 1 across. Variant: direction of the kerb edge as
   * `angleByte`; the stones (1.15 m) are counted along it in world space, as on the kerb face (MAT.KERB).
   */
  KERB: 1,
  /** Dirt (and rain water) in the gutter. uv: metres along, 0 (kerb) .. 1. */
  GUTTER: 2,
  /** Painted line. uv: metres along the way, -1..1 across. Variant: dash pattern (`DASH`). */
  LINE: 3,
  /** Zebra. uv: metres along the road, metres across it. Variant 1: yellow between the white stripes. */
  ZEBRA: 4,
  /** Solid paint: stop lines, arrows, letters, ticks. uv: metres. */
  PAINT: 5,
  /** Paved bed of a tram track. uv: metres along, metres across from the axis. */
  TRACKBED: 6,
  /** Grooved tram rail. uv: metres along, -1 (groove side) .. 1 across. Variant 1: plain rail on sleepers. */
  RAIL: 7,
  /** Cast iron in the road. uv: -1..1 both ways. Variant: 0 round cover, 1 square hatch, 2 storm grating, 3 point box. */
  COVER: 8,
  /** Tactile paving. uv: metres. */
  TACTILE: 9,
  /** Oil stain. uv: -1..1. Variant 1: the damp patch round a storm grating. */
  STAIN: 10,
  /** Ballast and sleepers of a railway track. uv: metres along, metres across. */
  BALLAST: 11,
  /** Speed bump. uv: metres across the road, 0..1 along. */
  BUMP: 12,
  /**
   * Wheel track worn into the asphalt: polished when dry, holding water when wet. uv: metres along, -1..1 across.
   * Variant 1: the dark band of oil drips down the middle of a lane.
   */
  RUT: 13,
  /** A repair of the roadway: a sawn rectangle of newer asphalt. uv: metres from its middle. Variant: half its width, 5 cm. */
  PATCH: 14,
  /** Dirt gathered along the foot of a wall (variant 0) or behind the kerb stones (1). uv: metres along, 0 (edge) .. 1. */
  DIRT: 15,
});

/** Dash patterns of `DECAL.LINE`: [stroke, gap] in metres (GOST R 51256, docs/style/street.md 9.2). */
export const DASH = Object.freeze([
  [0, 0], // 0: solid (1.1)
  [3, 9], // 1: 1.5 on main streets
  [1, 3], // 2: 1.5 on side streets
  [6, 2], // 3: 1.6 approach line
  [0.5, 0.5], // 4: 1.7 through a junction
  [1, 1], // 5: 1.10 yellow kerb line, no parking
]);

/** The dirt along the kerb reaches this far over the roadway, metres. */
const GUTTER_WIDTH = 0.6;
/** The grime along the foot of a wall and behind the kerb stones reaches this far over the pavement, metres. */
export const WALL_DIRT = 1.15;
const KERB_DIRT = 0.45;
/** Buildings without walls on the ground. */
const WALL_LESS = new Set(['roof', 'carport', 'canopy', 'porch', 'balcony', 'bridge', 'tent']);
/** Metres between two storm gratings on one kerb, at least. */
const GRATE_GAP = 18;

/** Metres over which a wheel track dies away towards a junction. */
const RUT_FADE = 7;

/**
 * The points of a wheel track from `a` to `b` metres along street `st`, and how strong it is at each of them (0..1):
 * it dies away over `RUT_FADE` at an end (`fadeA`, `fadeB`) that lies at a junction.
 */
function rutSpan(st, a, b, fadeA, fadeB) {
  const at = [a];
  const f = Math.min(RUT_FADE, (b - a) / 2);
  if (fadeA) at.push(a + f);
  if (fadeB && b - f > at[at.length - 1] + 0.1) at.push(b - f);
  at.push(b);
  const pts = [];
  const fade = [];
  for (let k = 0; k + 1 < at.length; k++) {
    const q = slicePolyline(st.pl, st.cum, at[k], at[k + 1], st.br ? 2 : 0);
    const i0 = pts.length ? 2 : 0;
    const f0 = k === 0 && fadeA ? 0 : 1;
    const f1 = k + 2 === at.length && fadeB ? 0 : 1;
    let s = 0;
    for (let i = 0; i < q.length; i += 2) {
      if (i) s += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
      if (i < i0) continue;
      pts.push(q[i], q[i + 1]);
      fade.push(f0 + (f1 - f0) * Math.min(1, s / (at[k + 1] - at[k])));
    }
  }
  return { a, b, pts, fade };
}

/** Track gauge, metres. */
export const GAUGE = 1.524;

const WHITE = lin('#e6e4da');
const YELLOW = lin('#e9b000');
const GRANITE = lin(KERB_COLOR);
const IRON = lin('#2e2a27');
const STEEL = lin('#b8b8b4');
const NEUTRAL = [255, 255, 255];
const SIGN_RED = lin('#c8201e');
const SIGN_BLACK = lin('#1d1d1d');
const BED = lin('#6c6a66');

function lin(hex) {
  const c = hexToRgb(hex) || [128, 128, 128];
  return [srgbToLinearByte(c[0]), srgbToLinearByte(c[1]), srgbToLinearByte(c[2])];
}

/** Growing arrays of one decal mesh. */
class Out {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.col = [];
    this.code = [];
    this.idx = [[], [], [], []];
    this.n = 0;
  }

  /** A vertex at plan point (x east, y north) and height h. */
  v(x, y, h, u, v, c, type, variant, wear, seed) {
    this.pos.push(x, h, -y);
    this.uv.push(u, v);
    this.col.push(c[0], c[1], c[2]);
    this.code.push(type, variant, wear, seed);
    return this.n++;
  }

  quad(level, a, b, c, d) {
    this.idx[level].push(a, b, c, a, c, d);
  }

  tri(level, a, b, c) {
    this.idx[level].push(a, b, c);
  }

  /**
   * @param {import('../relief/field.js').Field|null} [field] the hill under the tile: everything is cut along its lattice,
   *   as the ground below it is, so that it lies on it
   */
  finish(field = null) {
    const n = this.n;
    if (!n) return null;
    const position = Float32Array.from(this.pos);
    const normal = new Int8Array(n * 3);
    for (let k = 0; k < n; k++) normal[k * 3 + 1] = 127;
    if (field) return this._onHill(field, position, normal);
    const total = this.idx.reduce((s, a) => s + a.length, 0);
    const index = n > 65535 ? new Uint32Array(total) : new Uint16Array(total);
    let o = 0;
    for (const part of this.idx) {
      index.set(part, o);
      o += part.length;
    }
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < position.length; k += 3) {
      for (let a = 0; a < 3; a++) {
        if (position[k + a] < b[a]) b[a] = position[k + a];
        if (position[k + a] > b[a + 3]) b[a + 3] = position[k + a];
      }
    }
    return {
      attributes: { position, normal, color: Uint8Array.from(this.col), uv: Float32Array.from(this.uv), aGround: Uint8Array.from(this.code) },
      index,
      count: n,
      triangles: total / 3,
      bounds: b,
    };
  }

  _onHill(field, position, normal) {
    // level by level: the cut keeps the vertices there are and appends its own
    let attributes = { position, normal, color: Uint8Array.from(this.col), uv: Float32Array.from(this.uv), aGround: Uint8Array.from(this.code) };
    for (let k = 0; k < this.idx.length; k++) {
      const m = cut({ attributes, index: Uint32Array.from(this.idx[k]) }, field);
      attributes = m.attributes;
      this.idx[k] = m.index;
    }
    const p = attributes.position;
    const count = p.length / 3;
    const total = this.idx.reduce((s, a) => s + a.length, 0);
    const index = count > 65535 ? new Uint32Array(total) : new Uint16Array(total);
    let o = 0;
    for (const part of this.idx) {
      index.set(part, o);
      o += part.length;
    }
    const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < p.length; k++) {
      const a = k % 3;
      if (p[k] < bounds[a]) bounds[a] = p[k];
      if (p[k] > bounds[a + 3]) bounds[a + 3] = p[k];
    }
    return { attributes, index, count, triangles: total / 3, bounds };
  }
}

/* ------------------------------------------------------------------------------------------ polylines */

/** Cumulative lengths of a flat polyline. */
export function cumulative(pl) {
  const n = pl.length >> 1;
  const cum = new Float64Array(n);
  for (let k = 1; k < n; k++) cum[k] = cum[k - 1] + Math.hypot(pl[2 * k] - pl[2 * k - 2], pl[2 * k + 1] - pl[2 * k - 1]);
  return cum;
}

/**
 * The part of a polyline between two arc lengths, with its own vertices in between and, when `step` is
 * given, extra points so that no stretch is longer than `step`.
 * @returns {number[]} flat points; empty when the part is shorter than a centimetre
 */
export function slicePolyline(pl, cum, a, b, step = 0) {
  const n = cum.length;
  const L = cum[n - 1];
  a = Math.max(0, a);
  b = Math.min(L, b);
  if (b - a < 0.01) return [];
  const out = [];
  const at = (s, k) => {
    const t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    out.push(pl[2 * k] + (pl[2 * k + 2] - pl[2 * k]) * t, pl[2 * k + 1] + (pl[2 * k + 3] - pl[2 * k + 1]) * t);
  };
  let k = 0;
  while (k < n - 2 && cum[k + 1] <= a) k++;
  let s = a;
  at(s, k);
  for (;;) {
    const end = Math.min(b, cum[k + 1]);
    if (step > 0) {
      const m = Math.ceil((end - s) / step - 1e-9);
      for (let q = 1; q < m; q++) at(s + ((end - s) * q) / m, k);
    }
    if (end >= b - 1e-9 || k >= n - 2) {
      at(b, k);
      break;
    }
    out.push(pl[2 * k + 2], pl[2 * k + 3]);
    s = cum[k + 1];
    k++;
  }
  return out;
}

/** Point and unit tangent of a polyline at an arc length: `[x, y, tx, ty]`. */
export function pointAt(pl, cum, s) {
  const n = cum.length;
  let k = 0;
  while (k < n - 2 && cum[k + 1] < s) k++;
  const l = cum[k + 1] - cum[k] || 1;
  const t = Math.max(0, Math.min(1, (s - cum[k]) / l));
  const dx = (pl[2 * k + 2] - pl[2 * k]) / l;
  const dy = (pl[2 * k + 3] - pl[2 * k + 1]) / l;
  return [pl[2 * k] + dx * l * t, pl[2 * k + 1] + dy * l * t, dx, dy];
}

/**
 * For each point of a track (flat `pts`), the distance to the nearest other track beside it, on its left (`left`)
 * and on its right (`right`), measured along the normal of the track; 0 where no other track lies within
 * `lo`..`hi` metres. Used to pave the strip between the two tracks of a double line (the beds of the two tracks
 * alone leave a strip of bare roadway between them).
 * @param {number[]} pts flat points of the track
 * @param {number[][]} others flat polylines of the other tracks of the tile (metres)
 * @param {number} lo @param {number} hi
 * @returns {{left: Float32Array, right: Float32Array}}
 */
export function trackNeighbours(pts, others, lo, hi) {
  const n = pts.length >> 1;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const nrm = offsetPolyline(pts, 1);
  for (let k = 0; k < n; k++) {
    const px = pts[2 * k];
    const py = pts[2 * k + 1];
    let nx = nrm[2 * k] - px;
    let ny = nrm[2 * k + 1] - py;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    let bestL = Infinity;
    let bestR = Infinity;
    for (const o of others) {
      for (let i = 0; i + 3 < o.length; i += 2) {
        // where the normal line p + t n crosses the segment a-b
        const ax = o[i] - px;
        const ay = o[i + 1] - py;
        const ex = o[i + 2] - o[i];
        const ey = o[i + 3] - o[i + 1];
        const den = nx * ey - ny * ex;
        if (Math.abs(den) < 1e-6) continue;
        const t = (ax * ey - ay * ex) / den;
        const u = (ax * ny - ay * nx) / den;
        if (u < 0 || u > 1) continue;
        // nearly parallel only: a track that crosses at an angle is a junction, not a double line
        if (Math.abs(den) / (Math.hypot(ex, ey) || 1) < 0.94) continue;
        const a = Math.abs(t);
        if (a < lo || a > hi) continue;
        if (t > 0 && a < bestL) bestL = a;
        if (t < 0 && a < bestR) bestR = a;
      }
    }
    left[k] = bestL < Infinity ? bestL : 0;
    right[k] = bestR < Infinity ? bestR : 0;
  }
  return { left, right };
}

/* ------------------------------------------------------------------------------------------ the builder */

/**
 * @typedef {Object} StreetOptions
 * @property {number} i tile index @property {number} j tile index
 * @property {number} [tileSize] metres (250) @property {number} [curbHeight] (0.15)
 * @property {number} [density] 0..1.5: how many of the small things (covers, stains) are made (1)
 * @property {import('../geom/terrain.js').GroundSpecial} [special] city rules (parade streets, plazas)
 */

/**
 * @param {Object} tile decoded Tile of the data format
 * @param {StreetOptions} opts
 * @returns {{mesh: Object|null, stats: Object}} `mesh` is `MeshData` (see geom/meshbuf.js) with the layout above
 */
export function buildStreet(tile, opts) {
  const T = opts.tileSize || 250;
  const S = T * 100;
  const curb = opts.curbHeight !== undefined ? opts.curbHeight : 0.15;
  const density = opts.density !== undefined ? opts.density : 1;
  const e0 = opts.i * T;
  const n0 = opts.j * T;
  const tileKey = `${opts.i}_${opts.j}`;
  const special = opts.special || null;
  const out = new Out();
  const stats = { kerb: 0, lines: 0, zebras: 0, stopLines: 0, arrows: 0, letters: 0, bays: 0, covers: 0, gratings: 0, rails: 0, points: 0, tactile: 0, stains: 0, bumps: 0, zigzags: 0 };

  const wells = tileWells(tile, T);
  if (wells.length) wellIslands(tile, wells);

  /* ---- what lies where: 1 roadway, 2 water, 0 land; -1 beyond the tile and over a stair well */
  const polys = [];
  const kinds = [];
  for (const r of tile.roads || []) if (r && r.p && r.p[0] && r.p[0].length >= 6) (polys.push(r.p), kinds.push(1));
  for (const w of tile.water || []) if (w && w.p && w.p[0] && w.p[0].length >= 6) (polys.push(w.p), kinds.push(2));
  const grid = buildPolyGrid(S, 64, polys);
  const kindAt = (x, y) => {
    if (x < 0 || y < 0 || x > T || y > T) return -1;
    for (const w of wells) if (pointInRing(x * 100, y * 100, w.ring)) return -1;
    // a point on the tile border belongs to the polygon just inside it
    const m = S - 1;
    const p = classify(grid, Math.min(m, Math.max(1, x * 100)), Math.min(m, Math.max(1, y * 100)));
    return p < 0 ? 0 : kinds[p];
  };
  const decks = new Map();
  for (const b of tile.bridges || []) {
    if (!b || !Array.isArray(b.ax) || b.ax.length < 4 || decks.has(b.id)) continue;
    const prof = { L: b.L > 0 ? b.L : 0, rise: Number(b.rise) || 0, ramp: b.ramp > 0 ? Math.min(0.5, b.ramp) : 0.5 };
    const hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };
    decks.set(b.id, (x, y) => deckProfile(prof, closestOnPolyline(e0 + x, n0 + y, b.ax, hit).s, curb));
  }
  const groundAt = (x, y) => (kindAt(x, y) === 1 ? 0 : curb);

  /* ---- the parade streets and plazas of the city */
  const paradeLines = [];
  for (const pl of (special && special.parade) || []) {
    let near = false;
    for (let k = 1; k + 1 < pl.length && !near; k += 2) near = pl[k] > e0 - 60 && pl[k] < e0 + T + 60 && pl[k + 1] > n0 - 60 && pl[k + 1] < n0 + T + 60;
    if (near) paradeLines.push(pl);
  }
  const onParade = (x, y) => {
    const ex = e0 + x;
    const ny = n0 + y;
    for (const pl of paradeLines) {
      for (let k = 1; k + 3 < pl.length; k += 2) if (distSqToSegment(ex, ny, pl[k], pl[k + 1], pl[k + 2], pl[k + 3]) < 9) return true;
    }
    return false;
  };
  const inPlaza = (x, y) => {
    for (const z of (special && special.plazas) || []) {
      const r = z.ring;
      let inside = false;
      for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
        if (r[i + 1] > n0 + y !== r[j + 1] > n0 + y && e0 + x < ((r[j] - r[i]) * (n0 + y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  };

  /* ---- ribbons */
  /**
   * A strip along flat points `pts` between the offsets `o0` (uv.y = v0) and `o1` (uv.y = v1), left positive.
   * `hOf`: height, a number or a function of a plan point (evaluated at both edges of the strip).
   */
  const ribbon = (level, pts, s0, o0, o1, v0, v1, hOf, c, type, variant, wear, seed, closed = false) => {
    const n = pts.length >> 1;
    if (n < 2) return;
    if (o0 < o1) {
      // the left edge first: the triangles then face up
      let t = o0;
      o0 = o1;
      o1 = t;
      t = v0;
      v0 = v1;
      v1 = t;
    }
    const a = offsetPolyline(pts, o0, closed);
    const b = offsetPolyline(pts, o1, closed);
    let s = s0;
    let prev = -1;
    const m = closed ? n + 1 : n;
    for (let q = 0; q < m; q++) {
      const k = q % n;
      if (q > 0) {
        const p = (q - 1) % n;
        s += Math.hypot(pts[2 * k] - pts[2 * p], pts[2 * k + 1] - pts[2 * p + 1]);
      }
      const fn = typeof hOf === 'function';
      const ha = fn ? hOf(a[2 * k], a[2 * k + 1]) : hOf;
      const hb = fn ? hOf(b[2 * k], b[2 * k + 1]) : hOf;
      const w = typeof wear === 'number' ? wear : wear[k];
      const i0 = out.v(a[2 * k], a[2 * k + 1], ha, s, v0, c, type, variant, w, seed);
      out.v(b[2 * k], b[2 * k + 1], hb, s, v1, c, type, variant, w, seed);
      // counter-clockwise seen from above when o0 is to the left of o1
      if (prev >= 0) out.quad(level, prev, prev + 1, i0 + 1, i0);
      prev = i0;
    }
  };
  /**
   * The paving between two tram tracks: a TRACKBED strip of variant 1 (not cut by the ragged edge of a single bed)
   * on one side (`side` 1 left, -1 right) of the track `pts`, from `inner[k]` to `outer[k]` metres off its axis at
   * each point (a strip of no width where the other track is not beside it). uv.y is the offset itself, so the
   * pattern runs on from the track's own bed.
   */
  const stripRibbon = (pts, s0, side, inner, outer, hOf, seed) => {
    const n = pts.length >> 1;
    if (n < 2) return;
    const nrm = offsetPolyline(pts, 1);
    let s = s0;
    let prev = -1;
    for (let k = 0; k < n; k++) {
      if (k > 0) s += Math.hypot(pts[2 * k] - pts[2 * k - 2], pts[2 * k + 1] - pts[2 * k - 1]);
      const nx = nrm[2 * k] - pts[2 * k];
      const ny = nrm[2 * k + 1] - pts[2 * k + 1];
      // the left edge first, so that the triangles face up
      const oa = side > 0 ? outer[k] : -inner[k];
      const ob = side > 0 ? inner[k] : -outer[k];
      const ax = pts[2 * k] + nx * oa;
      const ay = pts[2 * k + 1] + ny * oa;
      const bx = pts[2 * k] + nx * ob;
      const by = pts[2 * k + 1] + ny * ob;
      const fn = typeof hOf === 'function';
      const i0 = out.v(ax, ay, fn ? hOf(ax, ay) : hOf, s, oa, BED, DECAL.TRACKBED, 1, 0, seed);
      out.v(bx, by, fn ? hOf(bx, by) : hOf, s, ob, BED, DECAL.TRACKBED, 1, 0, seed);
      if (prev >= 0 && (outer[k] > inner[k] || outer[k - 1] > inner[k - 1])) out.quad(0, prev, prev + 1, i0 + 1, i0);
      prev = i0;
    }
  };
  /**
   * A rectangle centred at (x, y), `along` its unit direction, half sizes `hl` along and `hw` across. `h`: height,
   * a number or a function of a plan point (evaluated at each corner).
   */
  const rect = (level, x, y, tx, ty, hl, hw, h, c, type, variant, wear, seed, u0, u1, v0, v1) => {
    const nx = -ty;
    const ny = tx;
    const corner = (px, py, u, v) => out.v(px, py, typeof h === 'function' ? h(px, py) : h, u, v, c, type, variant, wear, seed);
    const i0 = corner(x - tx * hl - nx * hw, y - ty * hl - ny * hw, u0, v0);
    corner(x + tx * hl - nx * hw, y + ty * hl - ny * hw, u1, v0);
    corner(x + tx * hl + nx * hw, y + ty * hl + ny * hw, u1, v1);
    corner(x - tx * hl + nx * hw, y - ty * hl + ny * hw, u0, v1);
    out.quad(level, i0, i0 + 1, i0 + 2, i0 + 3);
  };
  /** Painted polygon given in a local frame: x along `t`, y to the left. `pts`: flat local points of a fan. */
  const shape = (x, y, tx, ty, pts, h, c, wear, seed) => {
    const hf = typeof h === 'function' ? h : null;
    let area = 0;
    for (let k = 0, n = pts.length, j = n - 2; k < n; j = k, k += 2) area += pts[j] * pts[k + 1] - pts[k] * pts[j + 1];
    if (area < 0) {
      const r = [];
      for (let k = pts.length - 2; k >= 0; k -= 2) r.push(pts[k], pts[k + 1]);
      pts = r;
    }
    const i0 = out.n;
    for (let k = 0; k < pts.length; k += 2) {
      const px = x + tx * pts[k] - ty * pts[k + 1];
      const py = y + ty * pts[k] + tx * pts[k + 1];
      out.v(px, py, hf ? hf(px, py) : h, pts[k], pts[k + 1], c, DECAL.PAINT, 0, wear, seed);
    }
    for (let k = 1; k + 1 < pts.length / 2; k++) out.tri(1, i0, i0 + k, i0 + k + 1);
  };

  /**
   * The tops of the kerb stones along a kerb line (land on its left): a strip 0.15 wide, one quad per segment
   * so that each carries the direction of its edge (`aGround.y`, as `angleByte`); the ground shader lays the
   * joints of the kerb face by the same direction, so the joints of top and face meet. `flush`: stones sunk to the
   * roadway (across the mouth of a yard entrance).
   */
  const kerbTop = (pts, s0, closed, seed, flush = false) => {
    const n = pts.length >> 1;
    if (n < 2) return;
    const a = offsetPolyline(pts, 0.15, closed);
    let s = s0;
    const m = closed ? n : n - 1;
    for (let k = 0; k < m; k++) {
      const q = (k + 1) % n;
      const dx = pts[2 * q] - pts[2 * k];
      const dy = pts[2 * q + 1] - pts[2 * k + 1];
      const l = Math.hypot(dx, dy);
      if (l < 1e-4) continue;
      const ang = angleByte(((Math.atan2(dy, dx) % Math.PI) + Math.PI) % Math.PI);
      const h = (x, y) => (flush ? 0 : typeof landAt === 'function' ? landAt(x, y) : landAt);
      const i0 = out.v(a[2 * k], a[2 * k + 1], h(a[2 * k], a[2 * k + 1]), s, 1, GRANITE, DECAL.KERB, ang, 0, seed);
      out.v(pts[2 * k], pts[2 * k + 1], h(pts[2 * k], pts[2 * k + 1]), s, 0, GRANITE, DECAL.KERB, ang, 0, seed);
      out.v(pts[2 * q], pts[2 * q + 1], h(pts[2 * q], pts[2 * q + 1]), s + l, 0, GRANITE, DECAL.KERB, ang, 0, seed);
      out.v(a[2 * q], a[2 * q + 1], h(a[2 * q], a[2 * q + 1]), s + l, 1, GRANITE, DECAL.KERB, ang, 0, seed);
      out.quad(0, i0, i0 + 1, i0 + 2, i0 + 3);
      s += l;
    }
  };

  /* ---- kerbs and gutters */
  const kerbs = kerbLines(tile, { tileSize: T, special, i: opts.i, j: opts.j });
  // the crossings and the dropped kerbs at their ends (the ground mesh is ramped by the same rule)
  const crossings = tileCrossings(tile, { tileSize: T, i: opts.i, j: opts.j, special });
  const { ramps, mouths, crossingCount } = tileRamps(tile, crossings, kerbs, T);
  const boxes = rampBoxes(ramps);
  const landAt = ramps.length ? (x, y) => rampHeight(ramps, x, y, curb) : curb;
  const landAtOf = typeof landAt === 'function' ? landAt : () => landAt;
  stats.ramps = crossingCount;
  let kerbRun = hashFloat(tileKey, 'grate') * 40;
  /** Places of the gratings that stand every so many metres: kerb line, metres along it. */
  const between = [];
  const short = new Set();
  for (let q = 0; q < kerbs.length; q++) {
    const line = kerbs[q];
    if (line.yard) continue;
    const cum = cumulative(line.pts);
    const L = cum[cum.length - 1];
    stats.kerb += L;
    const seed = Math.floor(hashFloat(tileKey, 'kerb', q) * 255);
    const s0 = hashFloat(tileKey, 'kerbs', q) * 50;
    const dense = densifyNearRamps(line.pts, boxes, 0.25, ramps.length ? landAt : null);
    kerbTop(dense, s0, line.closed, seed);
    if (density >= 0.5) ribbon(0, dense, s0, 0.15, 0.15 + KERB_DIRT, 0, 1, landAt, NEUTRAL, DECAL.DIRT, 1, 0, seed, line.closed);
    ribbon(0, line.pts, s0, 0, -GUTTER_WIDTH, 0, 1, 0, NEUTRAL, DECAL.GUTTER, 0, 0, seed, line.closed);
    // an island in the roadway has none: the water runs from it to the kerbs of the street
    if (line.closed && L < 120) {
      short.add(line);
      continue;
    }
    // storm gratings: every 40-60 m of kerb (street.md 9.7)
    const rnd = rng(tileKey, 'grating', q);
    for (let s = 50 - kerbRun; s < L - 1; s += rnd.range(40, 60) / Math.max(0.25, density)) {
      if (s >= 1) between.push(q, s);
    }
    kerbRun = (kerbRun + L) % 50;
  }
  // A grating lies in the gutter against a raised kerb, along it, and stands alone: the next one on the same kerb, or
  // round the same corner, is GRATE_GAP away. Those at the low points before the crossings come first (street.md 9.7).
  const grates = [];
  const onKerb = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };
  const grate = (line, x, y, seed) => {
    closestOnPolyline(x, y, line.pts, onKerb);
    const k = 2 * onKerb.seg;
    const dx = line.pts[k + 2] - line.pts[k];
    const dy = line.pts[k + 3] - line.pts[k + 1];
    const l = Math.hypot(dx, dy);
    if (l < 1e-3) return false;
    const ux = dx / l;
    const uy = dy / l;
    // the roadway is on the right of a kerb line
    const gx = onKerb.x + uy * 0.24;
    const gy = onKerb.y - ux * 0.24;
    for (const e of [-0.42, 0.42]) {
      if (kindAt(gx + ux * e, gy + uy * e) !== 1) return false;
      const bx = onKerb.x + ux * e - uy * 0.2;
      const by = onKerb.y + uy * e + ux * 0.2;
      if (kindAt(bx, by) !== 0 || (typeof landAt === 'function' ? landAt(bx, by) : landAt) < curb - 0.02) return false;
    }
    for (const o of grates) {
      const d = Math.hypot(o[0] - gx, o[1] - gy);
      // (the kerb across the street runs the other way and has gratings of its own)
      if (d < (o[2] * ux + o[3] * uy < -0.5 ? 5 : GRATE_GAP)) return false;
    }
    grates.push([gx, gy, ux, uy]);
    if (density >= 0.5) rect(0, gx - uy * 0.02, gy + ux * 0.02, ux, uy, 1.1, 0.24, 0, NEUTRAL, DECAL.STAIN, 1, 0, seed, -1, 1, -0.6, 0.6);
    rect(2, gx, gy, ux, uy, 0.4, 0.2, 0, IRON, DECAL.COVER, 2, 0, seed, -1, 1, -1, 1);
    stats.gratings++;
    return true;
  };
  for (let r = 0; r < crossingCount * RAMP_STRIDE; r += RAMP_STRIDE) {
    const x = ramps[r];
    const y = ramps[r + 1];
    // the kerb the crossing comes down from
    let line = null;
    let best = 0.6;
    for (const q of kerbs) {
      if (q.yard || short.has(q) || closestOnPolyline(x, y, q.pts, onKerb).d >= best) continue;
      best = onKerb.d;
      line = q;
    }
    if (!line) continue;
    const cum = cumulative(line.pts);
    const at = closestOnPolyline(x, y, line.pts, onKerb).s;
    const side = hashFloat(tileKey, 'inlet', r) < 0.5 ? -1 : 1;
    const seed = Math.floor(hashFloat(tileKey, 'inlet', r + 1) * 255);
    for (const q of [side, -side]) {
      const s = at + q * (ramps[r + 4] + RAMP_FLARE + 0.8);
      if (s < 0.5 || s > cum[cum.length - 1] - 0.5) continue;
      const p = pointAt(line.pts, cum, s);
      if (grate(line, p[0], p[1], seed)) break;
    }
  }
  for (let k = 0; k < between.length; k += 2) {
    const line = kerbs[between[k]];
    const p = pointAt(line.pts, cumulative(line.pts), between[k + 1]);
    grate(line, p[0], p[1], Math.floor(hashFloat(tileKey, 'grating', k) * 255));
  }

  // the mouths of the yard entrances: the kerb of the street runs on across them, its stones sunk to the asphalt
  for (const m of mouths) {
    const end = m.half + 0.2;
    if (kindAt(m.x + m.dx * 0.6, m.y + m.dy * 0.6) !== 1) continue;
    const open = [1, -1].filter((s) => kindAt(m.x + m.ux * end * s + m.dx * 0.4, m.y + m.uy * end * s + m.dy * 0.4) !== 0);
    if (open.length) continue;
    const seed = Math.floor(hashFloat(tileKey, 'mouth', m.x, m.y) * 255);
    // the driveway on the left of the line, as the land of any other kerb
    const o = m.half * m.side;
    const line = [m.x - m.ux * o, m.y - m.uy * o, m.x + m.ux * o, m.y + m.uy * o];
    kerbTop(line, 0, false, seed, true);
    ribbon(0, line, 0, 0, -GUTTER_WIDTH, 0, 1, 0, NEUTRAL, DECAL.GUTTER, 0, 0, seed);
    stats.mouths = (stats.mouths || 0) + 1;
  }

  /* ---- the streets */
  /** @type {Array<Object>} */
  const streets = [];
  const nodes = new Map();
  for (const w of tile.ways || []) {
    if (!w || !Array.isArray(w.pl) || w.pl.length < 4 || !isDrivable(w.k)) continue;
    const pl = w.pl.map((v) => v / 100);
    const cum = cumulative(pl);
    const mid = pointAt(pl, cum, cum[cum.length - 1] / 2);
    const parade = paradeLines.length > 0 && onParade(mid[0], mid[1]);
    const tier = wayTier(w, parade);
    const width = w.w > 0 ? w.w : 4;
    // the lanes lie between the rows of parked cars, as in the navigation graph; offsets are left of the line
    const lay = laneLayout(w, LANE_WIDTH[w.k.endsWith('_link') ? w.k.slice(0, -5) : w.k] || 3.1);
    const st = { w, pl, cum, L: cum[cum.length - 1], tier, width, lay, lanes: lay.lanes, oneway: w.ow || 0, br: w.br || 0, cuts: [], crossings: [], plaza: inPlaza(mid[0], mid[1]) };
    streets.push(st);
    if (tier === 'D') continue;
    const n = pl.length >> 1;
    for (let k = 0; k < n; k++) {
      const key = `${w.pl[2 * k]}_${w.pl[2 * k + 1]}`;
      let e = nodes.get(key);
      if (!e) nodes.set(key, (e = { count: 0, half: 0, x: pl[2 * k], y: pl[2 * k + 1], ends: [] }));
      e.count += k === 0 || k === n - 1 ? 1 : 2;
      e.half = Math.max(e.half, width / 2);
      e.ends.push({ st, k, s: cum[k] });
    }
  }
  const height = (st) => (st.br && decks.has(st.br) ? decks.get(st.br) : 0);
  const nearest = (x, y, maxD, pred) => {
    let best = null;
    let bd = maxD;
    const hit = { s: 0, d: 0, x: 0, y: 0, seg: 0, t: 0 };
    for (const st of streets) {
      if (pred && !pred(st)) continue;
      closestOnPolyline(x, y, st.pl, hit);
      if (hit.d < bd) {
        bd = hit.d;
        best = { st, s: hit.s, d: hit.d };
      }
    }
    return best;
  };
  const marked = (st) => st.tier !== 'D' && !st.plaza && !st.w.tn;

  // Junctions cut the lines of a street.
  for (const st of streets) {
    if (!marked(st)) continue;
    const n = st.pl.length >> 1;
    for (let k = 0; k < n; k++) {
      const e = nodes.get(`${st.w.pl[2 * k]}_${st.w.pl[2 * k + 1]}`);
      if (e && e.count >= 3) st.cuts.push([st.cum[k] - e.half - 1.2, st.cum[k] + e.half + 1.2, 1]);
    }
  }

  // Crossings: the zebra, its tactile bands, and a cut in the lines.
  for (const c of crossings) {
    const p = c.p;
    const { x, y, tx, ty, zl, wRoad } = c;
    const hitWay = nearest(x, y, 4, null);
    const st = hitWay ? hitWay.st : null;
    const seed = Math.floor(hashFloat(tileKey, 'zebra', p.x, p.y) * 255);
    const wear = Math.floor(hashFloat(tileKey, 'zwear', p.x, p.y) * 200);
    const yellow = !p.sg && hashFloat(tileKey, 'zy', p.x, p.y) < 0.6 ? 1 : 0;
    const deck = st && st.br && decks.has(st.br) ? decks.get(st.br) : null;
    if (!c.plaza) {
      // stripes run along the traffic across the whole roadway (uv: metres along the road, metres across)
      rect(1, x, y, tx, ty, zl / 2, wRoad / 2 + 0.05, deck || 0, WHITE, DECAL.ZEBRA, yellow, wear, seed, -zl / 2, zl / 2, -wRoad / 2 - 0.05, wRoad / 2 + 0.05);
      stats.zebras++;
      // a tactile band across each dropped kerb, just behind the kerb stone (street.md 9.2, 9.3)
      for (const e of c.ends) {
        const o = e * RAMP_STRIDE;
        const ux = ramps[o + 2];
        const uy = ramps[o + 3];
        const cx = ramps[o] - uy * 0.47;
        const cy = ramps[o + 1] + ux * 0.47;
        rect(0, cx, cy, ux, uy, ramps[o + 4], 0.3, landAt, YELLOW, DECAL.TACTILE, 0, wear, seed, 0, 2 * ramps[o + 4], 0, 0.6);
        stats.tactile++;
      }
    }
    if (st) {
      // the lane lines end at the stop lines of a signalled crossing, at the zebra of a plain one
      const pad = p.sg ? 1.4 : 0.3;
      st.cuts.push([hitWay.s - zl / 2 - pad, hitWay.s + zl / 2 + pad, 0]);
      st.crossings.push({ s: hitWay.s, zl, sg: !!p.sg });
    }
  }

  // Lane and centre lines.
  const lineAt = (st, off, hw, dash, yellowLine, a, b) => {
    const h = height(st);
    const pts = slicePolyline(st.pl, st.cum, a, b, st.br ? 2 : 0);
    if (pts.length < 4) return;
    const wear = Math.floor(40 + hashFloat(st.w.id, 'wear', Math.round(off * 10)) * (st.tier === 'C' ? 190 : 130));
    ribbon(1, pts, (st.w.s0 || 0) + a, off + hw, off - hw, 1, -1, h, yellowLine ? YELLOW : WHITE, DECAL.LINE, dash, wear, st.w.id & 255);
    stats.lines += b - a;
  };
  for (const st of streets) {
    if (!marked(st) || st.L < 6) continue;
    // free stretches between the cuts
    const cuts = st.cuts.slice().sort((p, q) => p[0] - q[0]);
    const free = [];
    let pos = 0;
    for (const c of cuts) {
      if (c[0] > pos + 2) free.push([pos, c[0], c[2]]);
      pos = Math.max(pos, c[1]);
    }
    if (st.L > pos + 2) free.push([pos, st.L, -1]);
    st.free = free;
    const { lanes, width, tier, lay } = st;
    const hw = tier === 'A' ? 0.075 : 0.05;
    const lw = lay.lw;
    const twoWay = !st.oneway;
    // wheel tracks: two per lane, darkened by the tyres, where the water stands after rain (street.md 9.1);
    // they run on through the crossings and die away where the cars spread over a junction
    {
      const h = height(st);
      const jcuts = cuts.filter((c) => c[2] === 1);
      const spans = [];
      let at = 0;
      for (const c of jcuts) {
        if (c[0] > at + (at > 0 ? 2 * RUT_FADE : 3)) spans.push(rutSpan(st, at, c[0], at > 0, true));
        at = Math.max(at, c[1]);
      }
      if (st.L > at + 3) spans.push(rutSpan(st, at, st.L, at > 0, false));
      const wear = Math.floor(90 + hashFloat(st.w.id, 'rut') * 140);
      for (let k = 0; k < lanes; k++) {
        const lc = lay.top - (k + 0.5) * lw;
        for (const side of [-0.82, 0, 0.82]) {
          const off = lc + side;
          if (Math.abs(off) > width / 2 - 0.5) continue;
          for (const sp of spans) {
            if (sp.pts.length < 4) continue;
            // the oil band in the middle of the lane is wider and lies under the tracks
            const hw = side === 0 ? 0.42 : 0.3;
            ribbon(0, sp.pts, (st.w.s0 || 0) + sp.a, off + hw, off - hw, 1, -1, h, NEUTRAL, DECAL.RUT, side === 0 ? 1 : 0, sp.fade.map((f) => Math.round(f * wear)), (st.w.id + k * 7) & 255);
            if (side !== 0) stats.ruts = (stats.ruts || 0) + sp.b - sp.a;
          }
        }
      }
    }
    if (tier === 'C') {
      if (twoWay && lay.back && lay.edgeL - lay.edgeR >= 5.6) for (const f of free) lineAt(st, lay.top - lay.back * lw, hw, 2, false, f[0], f[1]);
      continue;
    }
    const centre = lay.back || -1;
    for (let k = 1; k < lanes; k++) {
      const off = lay.top - k * lw; // lanes counted from the left edge
      for (const f of free) {
        if (k === centre) {
          if (lanes >= 4) {
            lineAt(st, off + 0.11 + hw, hw, 0, false, f[0], f[1]);
            lineAt(st, off - 0.11 - hw, hw, 0, false, f[0], f[1]);
          } else lineAt(st, off, hw, 0, false, f[0], f[1]);
        } else if (tier === 'A' && lanes >= 4 && (k === 1 || k === lanes - 1)) {
          // the bus lane along the kerb is divided off by a solid line (1.1)
          lineAt(st, off, hw, 0, false, f[0], f[1]);
        } else {
          // the last metres before a junction are an approach line
          const solid = f[2] === 1 ? Math.min(20, (f[1] - f[0]) * 0.4) : 0;
          if (solid > 3) {
            lineAt(st, off, hw, 1, false, f[0], f[1] - solid);
            lineAt(st, off, hw, 3, false, f[1] - solid, f[1]);
          } else lineAt(st, off, hw, 1, false, f[0], f[1]);
        }
      }
    }
    // the bus lane of a parade avenue: the letter in the kerb-side lane (1.23.1)
    if (tier === 'A' && lanes >= 4 && !st.br) {
      const rnd = rng(st.w.id, 'bus');
      for (const dir of twoWay ? [1, -1] : [1]) {
        const off = dir > 0 ? lay.top - (lanes - 0.5) * lw : lay.top - 0.5 * lw;
        for (let s = ((st.w.s0 || 0) * -1) % 65; s < st.L - 6; s += 65) {
          const sa = s + rnd.range(18, 30);
          if (sa < 2 || sa > st.L - 6 || !free.some((f) => sa > f[0] + 3 && sa < f[1] - 8)) continue;
          const p = pointAt(st.pl, st.cum, sa);
          letterA(p[0] - p[3] * off, p[1] + p[2] * off, p[2] * dir, p[3] * dir, 0, Math.floor(rnd.range(60, 200)), st.w.id & 255);
        }
      }
    }
  }

  function letterA(x, y, tx, ty, h, wear, seed) {
    // 1.6 wide, 4 long, drawn stretched along the lane; the apex points along the traffic
    const leg = (sy) => shape(x, y, tx, ty, [0, sy * 0.8, 0, sy * 0.56, 4, 0, 4, sy * 0.24], h, WHITE, wear, seed);
    leg(1);
    leg(-1);
    shape(x, y, tx, ty, [1.1, -0.52, 1.75, -0.4, 1.75, 0.4, 1.1, 0.52], h, WHITE, wear, seed);
    stats.letters++;
  }
  function arrow(x, y, tx, ty, h, wear, seed, right) {
    shape(x, y, tx, ty, [0, -0.075, 3.0, -0.075, 3.0, 0.075, 0, 0.075], h, WHITE, wear, seed);
    shape(x, y, tx, ty, [3.0, -0.38, 5.0, 0, 3.0, 0.38], h, WHITE, wear, seed);
    if (right) {
      shape(x, y, tx, ty, [1.4, -0.075, 2.3, -0.62, 2.45, -0.5, 1.7, 0.0], h, WHITE, wear, seed);
      shape(x, y, tx, ty, [2.05, -0.8, 3.3, -0.95, 2.6, -0.2], h, WHITE, wear, seed);
    }
    stats.arrows++;
  }

  // Stop lines at signals, and the arrows before them.
  const halts = [];
  for (const p of tile.props || []) {
    if (!p || p.k !== 'signal') continue;
    const x = p.x / 100;
    const y = p.y / 100;
    const near = nearest(x, y, 16, (st) => marked(st) && !st.br);
    if (!near) continue;
    const st = near.st;
    const at = pointAt(st.pl, st.cum, near.s);
    const b = ((p.d || 0) * Math.PI) / 180;
    const dir = at[2] * Math.sin(b) + at[3] * Math.cos(b) >= 0 ? 1 : -1;
    if (st.oneway && st.oneway !== dir) continue;
    // before the crossing if there is one just ahead, else at the signal
    let s = near.s - dir * 1.0;
    for (const c of st.crossings) if (Math.abs(c.s - near.s) < 9) s = c.s - dir * (c.zl / 2 + 1.0);
    if (s < 0.5 || s > st.L - 0.5) continue;
    halts.push({ p, st, dir, s });
  }
  for (const [n, { p, st, dir, s }] of halts.entries()) {
    // one line to a junction, the first one: the posts beyond it (across the road, in the middle of the junction) have none
    if (halts.some((o, k) => o.st === st && o.dir === dir && (s - o.s) * dir < 20 && ((s - o.s) * dir > 0.01 || (k < n && Math.abs(s - o.s) <= 0.01)))) continue;
    const q = pointAt(st.pl, st.cum, s);
    const { lw, back, top, edgeL, edgeR } = st.lay;
    // lanes against the polyline are on its left: `back` of them, beyond the centre line at `split`
    const split = top - back * lw;
    const whole = !back;
    const own = whole ? st.lanes : dir > 0 ? st.lanes - back : back;
    const lo = whole || dir > 0 ? edgeR : split;
    const hi = whole || dir < 0 ? edgeL : split;
    const mid = (lo + hi) / 2;
    const wear = Math.floor(30 + hashFloat(tileKey, 'stop', p.x, p.y) * 150);
    rect(1, q[0] - q[3] * mid, q[1] + q[2] * mid, q[2], q[3], 0.2, (hi - lo) / 2 - 0.1, 0, WHITE, DECAL.PAINT, 0, wear, p.x & 255, 0, 0.4, lo, hi);
    stats.stopLines++;
    // where the cars stand waiting, they drip: under the engines of the first two in each lane
    const drip = rng(tileKey, 'drip', p.x, p.y);
    for (let k = 0; k < own * 2; k++) {
      if (drip.next() > 0.75 * density) continue;
      const sd = s - dir * (1.6 + (k >= own ? 5.5 : 0) + drip.range(0, 1.4));
      if (sd < 0.5 || sd > st.L - 0.5) continue;
      const o = lo + ((hi - lo) * ((k % own) + 0.5)) / own + drip.range(-0.35, 0.35);
      const at = pointAt(st.pl, st.cum, sd);
      const x = at[0] - at[3] * o;
      const y = at[1] + at[2] * o;
      const r = drip.range(0.25, 0.55);
      if (st.br || kindAt(x, y) !== 1) continue;
      rect(3, x, y, 1, 0, r, r, 0, NEUTRAL, DECAL.STAIN, 0, 0, drip.int(0, 255), -1, 1, -1, 1);
      stats.stains++;
    }
    if (own >= 2 && st.tier !== 'C') {
      for (const back of [7, 27]) {
        const sa = s - dir * (back + 5);
        if (sa < 1 || sa > st.L - 1) continue;
        const a = pointAt(st.pl, st.cum, sa);
        for (let k = 0; k < own; k++) {
          const off = dir > 0 ? top - (st.lanes - 0.5 - k) * lw : top - (k + 0.5) * lw;
          arrow(a[0] - a[3] * off, a[1] + a[2] * off, a[2] * dir, a[3] * dir, 0, wear, p.x & 255, k === 0);
        }
      }
    }
  }

  // A warning sign painted on the road before an unsignalled crossing of a tier B street (1.24.1, p 0.2): the
  // red-bordered triangle with a walker on a zebra, stretched to 2 x 4 so that it reads from the driver's seat.
  function crossingSign(x, y, tx, ty, wear, seed) {
    const sh = (pts, c) => shape(x, y, tx, ty, pts, 0, c, wear, seed);
    sh([0, -1, 4, 0, 0, 1], SIGN_RED);
    sh([0.2, -0.744, 3.175, 0, 0.2, 0.744], WHITE);
    for (const sy of [-0.42, -0.14, 0.14, 0.42]) sh([0.5, sy - 0.08, 0.72, sy - 0.08, 0.72, sy + 0.08, 0.5, sy + 0.08], SIGN_BLACK);
    sh([1.5, -0.07, 2.2, -0.02, 2.2, 0.1, 1.5, 0.07], SIGN_BLACK); // body, leaning into the stride
    sh([1.55, -0.05, 0.95, -0.27, 0.92, -0.17, 1.5, 0.05], SIGN_BLACK); // legs
    sh([1.55, 0.05, 0.95, 0.22, 0.98, 0.3, 1.6, -0.02], SIGN_BLACK);
    sh([2.15, -0.03, 1.75, -0.24, 1.72, -0.17, 2.1, 0.05], SIGN_BLACK); // arms
    sh([2.15, 0.07, 1.8, 0.2, 1.84, 0.27, 2.2, 0.0], SIGN_BLACK);
    const head = [];
    for (let k = 0; k < 8; k++) head.push(2.45 + 0.17 * Math.cos((k * Math.PI) / 4), 0.06 + 0.09 * Math.sin((k * Math.PI) / 4));
    sh(head, SIGN_BLACK);
    stats.signs = (stats.signs || 0) + 1;
  }
  for (const st of streets) {
    if (st.tier !== 'B' || st.br || !st.free || !st.crossings.length) continue;
    const { lw, back, top } = st.lay;
    for (const c of st.crossings) {
      if (c.sg || hashFloat(st.w.id, 'sign', Math.round(c.s)) >= 0.2) continue;
      for (const dir of st.oneway ? [st.oneway] : [1, -1]) {
        const sa = c.s - dir * (c.zl / 2 + 14);
        const sb = sa + dir * 4;
        if (!st.free.some((f) => Math.min(sa, sb) > f[0] + 1 && Math.max(sa, sb) < f[1] - 1)) continue;
        const a = pointAt(st.pl, st.cum, sa);
        const own = back ? (dir > 0 ? st.lanes - back : back) : st.lanes;
        const wear = Math.floor(40 + hashFloat(st.w.id, 'signw', Math.round(c.s)) * 150);
        for (let k = 0; k < own; k++) {
          const off = dir > 0 ? top - (st.lanes - 0.5 - k) * lw : top - (k + 0.5) * lw;
          if (lw < 2.6) continue;
          crossingSign(a[0] - a[3] * off, a[1] + a[2] * off, a[2] * dir, a[3] * dir, wear, st.w.id & 255);
        }
      }
    }
  }

  // Junctions: give-way triangles where a side street meets a main one without lights (1.13), and now and then
  // a yellow box on a busy junction of two main streets (1.26).
  const signals = (tile.props || []).filter((p) => p && p.k === 'signal');
  const lit = (x, y, r) => signals.some((p) => (p.x / 100 - x) ** 2 + (p.y / 100 - y) ** 2 < r * r);
  const MAIN = (st) => st.tier === 'A' || st.tier === 'B';
  for (const e of nodes.values()) {
    if (e.count < 3 || e.x < 2 || e.y < 2 || e.x > T - 2 || e.y > T - 2) continue;
    const mains = e.ends.filter((q) => MAIN(q.st) && marked(q.st) && !q.st.br);
    if (!mains.length || lit(e.x, e.y, 25)) {
      if (mains.length >= 3 && lit(e.x, e.y, 25) && hashFloat(tileKey, 'box', e.x, e.y) < 0.15) {
        // the box covers the crossing of the two widest roadways
        const a = mains[0].st;
        const p = pointAt(a.pl, a.cum, mains[0].s);
        const other = mains.find((q) => q.st !== a) || mains[0];
        const hx = Math.max(4, Math.min(14, other.st.width / 2 - 0.5));
        const hy = Math.max(4, Math.min(14, a.width / 2 - 0.5));
        yellowBox(e.x, e.y, p[2], p[3], hx, hy, Math.floor(hashFloat(tileKey, 'boxw', e.x) * 160));
      }
      continue;
    }
    for (const q of e.ends) {
      const st = q.st;
      if (st.tier !== 'C' || !marked(st) || st.br) continue;
      const n = st.pl.length >> 1;
      if (q.k !== 0 && q.k !== n - 1) continue; // the side street must end here
      const dir = q.k === 0 ? -1 : 1; // the traffic that approaches the junction runs this way along the line
      if (st.oneway && st.oneway !== dir) continue;
      const s = q.s - dir * (e.half + 1.2);
      if (s < 1 || s > st.L - 1) continue;
      const p = pointAt(st.pl, st.cum, s);
      const tx = p[2] * dir;
      const ty = p[3] * dir;
      // across the lanes of the approaching traffic: the right half of a two-way street, all of a one-way one
      // (`o` counts to the left of the direction of travel)
      const { edgeL, edgeR, back, top, lw } = st.lay;
      const split = back ? top - back * lw : 0;
      const lo = (dir > 0 ? edgeR : -edgeL) + 0.3;
      const hi = st.oneway ? (dir > 0 ? edgeL : -edgeR) - 0.3 : dir * split - 0.15;
      const wear = Math.floor(50 + hashFloat(st.w.id, 'giveway', q.k) * 170);
      for (let o = lo + 0.25; o + 0.25 <= hi; o += 0.75) {
        // `o` to the left of the direction of travel; the apex points at the driver
        const cx = p[0] - ty * o;
        const cy = p[1] + tx * o;
        shape(cx, cy, tx, ty, [0, -0.25, 0, 0.25, -0.65, 0], 0, WHITE, wear, st.w.id & 255);
      }
      stats.giveway = (stats.giveway || 0) + 1;
    }
  }

  function yellowBox(x, y, tx, ty, hx, hy, wear) {
    // outline and a diagonal grid of yellow lines 0.12 wide, cells of about 2 m, in a box hx along t, hy across
    const seed = Math.floor(x * 7 + y) & 255;
    const line = (ax, ay, bx, by) => {
      const dx = bx - ax;
      const dy = by - ay;
      const l = Math.hypot(dx, dy);
      if (l < 0.3) return;
      const ux = (tx * dx - ty * dy) / l;
      const uy = (ty * dx + tx * dy) / l;
      const mx = x + tx * (ax + bx) * 0.5 - ty * (ay + by) * 0.5;
      const my = y + ty * (ax + bx) * 0.5 + tx * (ay + by) * 0.5;
      rect(1, mx, my, ux, uy, l / 2, 0.06, 0, YELLOW, DECAL.PAINT, 0, wear, seed, 0, l, -0.06, 0.06);
    };
    line(-hx, -hy, hx, -hy);
    line(hx, -hy, hx, hy);
    line(hx, hy, -hx, hy);
    line(-hx, hy, -hx, -hy);
    const step = 2.2 * Math.SQRT2;
    for (const sgn of [1, -1]) {
      // lines y = sgn * x + c, clipped to the box
      for (let c = -(hx + hy) + step / 2; c < hx + hy; c += step) {
        const pts = [];
        for (const X of [-hx, hx]) {
          const Y = sgn * X + c;
          if (Y >= -hy && Y <= hy) pts.push([X, Y]);
        }
        for (const Y of [-hy, hy]) {
          const X = sgn * (Y - c);
          if (X > -hx && X < hx) pts.push([X, Y]);
        }
        if (pts.length >= 2) line(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
      }
    }
    stats.boxes = (stats.boxes || 0) + 1;
  }

  // Yellow kerb lines on the main streets where stopping or parking is forbidden (1.4 solid, 1.10 broken).
  for (let q = 0; q < kerbs.length; q++) {
    const line = kerbs[q];
    if (line.yard || hashFloat(tileKey, 'kerbline', q) > 0.3) continue;
    const cum = cumulative(line.pts);
    const L = cum[cum.length - 1];
    if (L < 15) continue;
    const mid = pointAt(line.pts, cum, L / 2);
    const st = nearest(mid[0], mid[1], 30, (s) => !s.br);
    if (!st || !MAIN(st.st)) continue;
    // on the roadway against the kerb: the roadway is on the right of a kerb line
    const pts = slicePolyline(line.pts, cum, 1, L - 1);
    if (pts.length < 4) continue;
    const dash = hashFloat(tileKey, 'kerbdash', q) < 0.5 ? 0 : 5;
    ribbon(1, pts, 0, -0.06, -0.16, 1, -1, 0, YELLOW, DECAL.LINE, dash, Math.floor(60 + hashFloat(tileKey, 'kw', q) * 150), q & 255);
    stats.kerbLines = (stats.kerbLines || 0) + L;
  }

  // Where cars stand: corner marks of 2 x 6 m bays on some streets (the paid parking of the centre), oil under the engines.
  for (const st of streets) {
    if (!marked(st) || st.br || !(st.lay.rowL || st.lay.rowR)) continue;
    const street = st.w.n || st.w.id; // the same along the whole street
    const painted = hashFloat(street, 'bays') < 0.55;
    const wear = Math.floor(60 + 160 * hashFloat(street, 'baywear'));
    for (const side of [1, -1]) {
      if (!(side > 0 ? st.lay.rowL : st.lay.rowR)) continue;
      const off = side > 0 ? st.lay.edgeL : st.lay.edgeR;
      const rnd = rng(st.w.id, 'bay', side);
      for (const f of st.free || []) {
        for (let s = f[0] + 4; s < f[1] - 4; s += 6) {
          const p = pointAt(st.pl, st.cum, s);
          const x = p[0] - p[3] * off;
          const y = p[1] + p[2] * off;
          if (kindAt(x, y) !== 1) continue;
          if (painted) {
            rect(1, x, y, p[2], p[3], 0.5, 0.05, 0, WHITE, DECAL.PAINT, 0, wear, st.w.id & 255, 0, 1, 0, 0.1);
            rect(1, x - p[3] * side * 0.4, y + p[2] * side * 0.4, p[2], p[3], 0.05, 0.4, 0, WHITE, DECAL.PAINT, 0, wear, st.w.id & 255, 0, 0.1, 0, 0.8);
            stats.bays++;
          }
          if (rnd.next() < 0.45 * density) {
            const ox = x + p[2] * rnd.range(1, 5) - p[3] * side * rnd.range(0.7, 1.3);
            const oy = y + p[3] * rnd.range(1, 5) + p[2] * side * rnd.range(0.7, 1.3);
            const r = rnd.range(0.25, 0.6);
            if (kindAt(ox, oy) === 1) {
              rect(3, ox, oy, 1, 0, r, r, 0, NEUTRAL, DECAL.STAIN, 0, 0, rnd.int(0, 255), -1, 1, -1, 1);
              stats.stains++;
            }
          }
        }
      }
    }
  }

  // Repairs (street.md 9.1: ordinary streets only, 1-6 m2, one tile in five; none on the main and the parade ones): sawn
  // rectangles along the street, inside a lane, clear of the painted lines, the crossings and the junctions.
  for (const st of streets) {
    if (st.tier !== 'C' || !marked(st) || st.br || !st.free) continue;
    const rnd = rng(st.w.id, 'patch', st.w.s0 || 0);
    const { lw, lanes, top } = st.lay;
    for (const f of st.free) {
      for (let s = f[0] + 4 + rnd.range(0, 90); s < f[1] - 8; s += rnd.range(70, 190)) {
        const hl = rnd.range(0.6, 2.4);
        const hw = Math.min(lw / 2 - 0.35, rnd.range(0.35, 0.75));
        const room = lw / 2 - 0.3 - hw;
        const off = top - (rnd.int(0, lanes - 1) + 0.5) * lw + rnd.range(-room, room);
        const p = pointAt(st.pl, st.cum, s + hl);
        const x = p[0] - p[3] * off;
        const y = p[1] + p[2] * off;
        if (hw < 0.3 || [1, -1].some((q) => kindAt(x + p[2] * hl * q, y + p[3] * hl * q) !== 1)) continue;
        rect(0, x, y, p[2], p[3], hl, hw, 0, NEUTRAL, DECAL.PATCH, Math.round(hw * 20), Math.round(hl * 50), rnd.int(0, 255), -hl, hl, -hw, hw);
        stats.patches = (stats.patches || 0) + 1;
      }
    }
  }

  // The yellow zigzag of a stop (1.17), speed bumps.
  for (const p of tile.props || []) {
    if (!p) continue;
    if (p.k === 'stop' && (p.t === 'bus' || p.t === 'trolleybus')) {
      const near = nearest(p.x / 100, p.y / 100, 14, (st) => marked(st) && !st.br);
      if (!near) continue;
      const st = near.st;
      const at = pointAt(st.pl, st.cum, near.s);
      const b = ((p.d || 0) * Math.PI) / 180;
      const dir = at[2] * Math.sin(b) + at[3] * Math.cos(b) >= 0 ? 1 : -1;
      const off = -dir * (st.width / 2 - 0.75);
      const a = Math.max(0.5, near.s - 12);
      const e = Math.min(st.L - 0.5, near.s + 8);
      const zig = [];
      for (let s = a, k = 0; s <= e; s += 1.0, k++) {
        const q = pointAt(st.pl, st.cum, s);
        const o = off + (k % 2 ? 0.45 : -0.45) * -dir;
        zig.push(q[0] - q[3] * o, q[1] + q[2] * o);
      }
      if (zig.length >= 6) {
        ribbon(1, zig, 0, 0.05, -0.05, 1, -1, 0, YELLOW, DECAL.LINE, 0, Math.floor(60 + hashFloat(tileKey, 'zig', p.x) * 150), p.x & 255);
        stats.zigzags++;
      }
    } else if (p.k === 'bump') {
      const b = ((p.d || 0) * Math.PI) / 180;
      const w = p.w > 0 ? p.w : 5;
      if (kindAt(p.x / 100, p.y / 100) !== 1) continue;
      rect(1, p.x / 100, p.y / 100, Math.sin(b), Math.cos(b), 0.45, w / 2, 0, YELLOW, DECAL.BUMP, 0, Math.floor(hashFloat(tileKey, 'bump', p.x) * 180), p.x & 255, 0, 1, -w / 2, w / 2);
      stats.bumps++;
    }
  }

  /* ---- tram tracks and railway tracks */
  const railNodes = new Map();
  const rails = (tile.rails || []).filter((r) => r && Array.isArray(r.pl) && r.pl.length >= 4);
  for (const r of rails) {
    if (r.k !== 'tram') continue;
    const n = r.pl.length >> 1;
    for (let k = 0; k < n; k++) {
      const key = `${r.pl[2 * k]}_${r.pl[2 * k + 1]}`;
      railNodes.set(key, (railNodes.get(key) || 0) + (k === 0 || k === n - 1 ? 1 : 2));
    }
  }
  const tramLines = new Map();
  for (const r of rails) if (r.k === 'tram') tramLines.set(r, r.pl.map((v) => v / 100));
  for (const r of rails) {
    const pl = r.pl.map((v) => v / 100);
    const cum = cumulative(pl);
    const L = cum[cum.length - 1];
    const deck = r.br && decks.has(r.br) ? decks.get(r.br) : null;
    const pts = slicePolyline(pl, cum, 0, L, deck ? 2 : 6);
    if (pts.length < 4) continue;
    const tram = r.k === 'tram';
    const hOf = deck || groundAt;
    const s0 = r.s0 || 0;
    const seed = r.id & 255;
    if (tram) {
      // In the roadway the track lies in a paved bed with grooved rails; on its own strip of land (the reserved
      // tracks outside the centre) it lies on ballast and sleepers with plain rails.
      const runs = [];
      const np = pts.length >> 1;
      let start = 0;
      let s = s0;
      let runS = s0;
      const onLand = (k) => !deck && kindAt(pts[2 * k], pts[2 * k + 1]) === 0;
      let land = onLand(0);
      for (let k = 1; k < np; k++) {
        s += Math.hypot(pts[2 * k] - pts[2 * k - 2], pts[2 * k + 1] - pts[2 * k - 1]);
        const l = k < np - 1 ? onLand(k) : land;
        if (l !== land || k === np - 1) {
          runs.push({ pts: pts.slice(2 * start, 2 * k + 2), land, s0: runS });
          start = k;
          runS = s;
          land = l;
        }
      }
      for (const run of runs) {
        if (run.pts.length < 4) continue;
        if (run.land) {
          ribbon(0, run.pts, run.s0, 1.5, -1.5, 1.5, -1.5, hOf, lin('#6e665c'), DECAL.BALLAST, 0, 0, seed);
          for (const side of [1, -1]) ribbon(2, run.pts, run.s0, side * (GAUGE / 2 + 0.035) + 0.035, side * (GAUGE / 2 + 0.035) - 0.035, 1, -1, hOf, STEEL, DECAL.RAIL, 1, 0, seed);
          stats.railsOnLand = (stats.railsOnLand || 0) + 1;
        } else {
          ribbon(0, run.pts, run.s0, 1.3, -1.3, 1.3, -1.3, hOf, BED, DECAL.TRACKBED, 0, 0, seed);
          // the strip between the two tracks of a double line is paved too, each track's bed reaching halfway
          // (the two beds alone left a strip of bare roadway down the middle of the street)
          const others = [];
          for (const [o, opl] of tramLines) if (o !== r) others.push(opl);
          if (others.length) {
            const nb = trackNeighbours(run.pts, others, 2.4, 5.2);
            for (const [side, dist] of [[1, nb.left], [-1, nb.right]]) {
              if (!dist.some((d) => d > 0)) continue;
              const inner = Array.from(dist, () => 1.1);
              const outer = Array.from(dist, (d) => (d > 0 ? d / 2 + 0.06 : 1.1));
              stripRibbon(run.pts, run.s0, side, inner, outer, hOf, seed);
            }
          }
          for (const side of [1, -1]) {
            const c = side * (GAUGE / 2 + 0.008);
            // the groove is on the inner side of the head
            ribbon(2, run.pts, run.s0, c + 0.05, c - 0.05, side, -side, hOf, STEEL, DECAL.RAIL, 0, 0, seed);
          }
        }
      }
      // points: where a track leaves or joins another, a steel frog between the rails and the box of the lever
      const n = r.pl.length >> 1;
      for (const k of [0, n - 1]) {
        if ((railNodes.get(`${r.pl[2 * k]}_${r.pl[2 * k + 1]}`) || 0) < 3) continue;
        const sa = k === 0 ? Math.min(L, 5) : Math.max(0, L - 5);
        const p = pointAt(pl, cum, sa);
        const h = hOf(p[0], p[1]);
        rect(2, p[0], p[1], p[2], p[3], 0.9, 0.16, h, STEEL, DECAL.COVER, 3, 0, seed, -1, 1, -1, 1);
        rect(2, p[0] - p[3] * 1.15, p[1] + p[2] * 1.15, p[2], p[3], 0.35, 0.22, h, IRON, DECAL.COVER, 1, 0, seed, -1, 1, -1, 1);
        stats.points++;
      }
    } else {
      ribbon(0, pts, s0, 1.7, -1.7, 1.7, -1.7, hOf, lin('#6e665c'), DECAL.BALLAST, 0, 0, seed);
      for (const side of [1, -1]) ribbon(2, pts, s0, side * 0.762 + 0.04, side * 0.762 - 0.04, 1, -1, hOf, STEEL, DECAL.RAIL, 1, 0, seed);
    }
    stats.rails += L;
  }

  /* ---- cast iron in the road: covers by the street tier (street.md 2.2, 9.7), mapped ones where the data has them */
  const placed = [];
  const cover = (x, y, tx, ty, variant, seed) => {
    const k = kindAt(x, y);
    if (k !== 0 && k !== 1) return false;
    // never two on each other
    for (let q = 0; q < placed.length; q += 2) if ((placed[q] - x) ** 2 + (placed[q + 1] - y) ** 2 < 1.21) return false;
    placed.push(x, y);
    const r = variant === 1 ? 0.33 : 0.435;
    rect(2, x, y, tx, ty, r, r, k === 1 ? 0 : curb, IRON, DECAL.COVER, variant, 0, seed, -1, 1, -1, 1);
    stats.covers++;
    return true;
  };
  for (const p of tile.props || []) {
    if (p && p.k === 'manhole') cover(p.x / 100, p.y / 100, 1, 0, 0, (p.x * 7 + p.y) & 255);
  }
  for (const st of streets) {
    if (st.br || st.w.tn || st.plaza) continue;
    const rate = (st.tier === 'A' || st.tier === 'B' ? 12 : st.tier === 'C' ? 10 : 8) / 100; // both sides, per metre (street.md 2.2)
    const rnd = rng(st.w.id, 'covers', st.w.s0 || 0);
    const n = Math.floor(st.L * rate * density + rnd.next());
    for (let k = 0; k < n; k++) {
      const p = pointAt(st.pl, st.cum, rnd.range(0.5, Math.max(0.6, st.L - 0.5)));
      const onPavement = st.tier !== 'D' && rnd.next() < 0.22;
      const off = onPavement ? (rnd.next() < 0.5 ? -1 : 1) * (st.width / 2 + rnd.range(0.7, 2.0)) : rnd.range(-1, 1) * Math.max(0.3, st.width / 2 - 0.7);
      const x = p[0] - p[3] * off;
      const y = p[1] + p[2] * off;
      if (onPavement && kindAt(x, y) !== 0) continue;
      const a = rnd.range(0, Math.PI);
      const row = rnd.next() < 0.1 ? 3 : 1; // three in a row over a chamber
      for (let q = 0; q < row; q++) cover(x + p[2] * q * 1.25, y + p[3] * q * 1.25, Math.cos(a + q), Math.sin(a + q), 0, rnd.int(0, 255));
    }
    // square hatches of the cable chambers (street.md 9.7): in the pavements of the main streets, square to the kerb,
    // one here and one there. (On the roadway, three side by side, they were taken for a crowd of storm gratings.)
    if (st.tier !== 'A' && st.tier !== 'B') continue;
    const pick = rng(st.w.id, 'hatches', st.w.s0 || 0);
    for (let s = pick.range(0, 60); s < st.L; s += pick.range(45, 75) / Math.max(0.25, density)) {
      const p = pointAt(st.pl, st.cum, s);
      const off = (pick.next() < 0.5 ? -1 : 1) * (st.width / 2 + pick.range(0.9, 2.2));
      const x = p[0] - p[3] * off;
      const y = p[1] + p[2] * off;
      if (density > 0 && kindAt(x, y) === 0) cover(x, y, p[2], p[3], 1, pick.int(0, 255));
    }
  }

  /* ---- the grime along the foot of the walls (houses that stand on the ground; not across the mouth of a passage) */
  if (density >= 0.5) {
    // (a house may reach over the border of the tile: there the land goes on)
    const onLand = (x, y) => {
      const k = kindAt(x, y);
      return k === 0 || (k < 0 && (x < 0 || y < 0 || x > T || y > T));
    };
    // a house drawn by its parts: which of them stand on the ground (an upper storey over an open arcade does not)
    const feet = new Map();
    for (const p of tile.parts || []) {
      if (!p || !p.b || !p.p || p.mh > 0 || WALL_LESS.has(p.k)) continue;
      if (!feet.has(p.b)) feet.set(p.b, []);
      feet.get(p.b).push(p.p);
    }
    for (const b of tile.buildings || []) {
      if (!b || !b.p || b.nw || b.mh > 0 || WALL_LESS.has(b.k)) continue;
      const stands = b.hp ? feet.get(b.id) || [] : null;
      const seed = Math.floor(hashFloat(b.id, 'grime') * 255);
      for (let r = 0; r < b.p.length; r++) {
        const ring = b.p[r];
        const n = ring.length >> 1;
        if (n < 3) continue;
        let area = 0;
        for (let k = 0, j = n - 1; k < n; j = k++) area += ring[2 * j] * ring[2 * k + 1] - ring[2 * k] * ring[2 * j + 1];
        // the open side: right of an outline that runs anticlockwise, and of a court that runs clockwise
        const side = (area > 0) === (r === 0) ? 1 : -1;
        const flags = b.wf && b.wf[r];
        let s = 0;
        let px = 0;
        let py = 0;
        let last = -1; // the outer corner of the strip before, for the wedge round a corner of the house
        for (let k = 0; k <= n; k++) {
          const k0 = k % n;
          const q = (k + 1) % n;
          const ax = ring[2 * k0] / 100;
          const ay = ring[2 * k0 + 1] / 100;
          const dx = ring[2 * q] / 100 - ax;
          const dy = ring[2 * q + 1] / 100 - ay;
          const l = Math.hypot(dx, dy);
          if (l < 1e-3) continue;
          const nx = (dy / l) * side;
          const ny = (-dx / l) * side;
          const open = !(flags && flags[k0] & 5);
          const vtx = (x, y, u, v) => out.v(x, y, landAtOf(x, y), u, v, NEUTRAL, DECAL.DIRT, 0, 0, seed);
          if (open && last >= 0 && (px * ny - py * nx) * side > 0.05) {
            const w = vtx(ax, ay, s, 0);
            const e = vtx(ax + nx * WALL_DIRT, ay + ny * WALL_DIRT, s, 1);
            if (side > 0) out.tri(0, w, last, e);
            else out.tri(0, w, e, last);
          }
          last = -1;
          if (k === n) break;
          if (open) {
            // the walls between the mouths of the passages on this edge
            const gaps = (b.ao || []).filter((o) => o[0] === r && o[1] === k0).map((o) => [o[2] / 100, o[3] / 100]);
            // nor is there any where a roadway comes up to the wall, or where no part of the house comes down to the
            // ground just inside the outline
            const m = Math.max(1, Math.ceil(l / 1.5));
            for (let q = 0; q < m; q++) {
              const t = ((q + 0.5) * l) / m;
              const wx = ax + (dx / l) * t;
              const wy = ay + (dy / l) * t;
              const foot = !stands || stands.some((p) => pointInRings((wx - nx * 0.3) * 100, (wy - ny * 0.3) * 100, p));
              if (!foot || !onLand(wx + nx * 0.4, wy + ny * 0.4)) gaps.push([(q * l) / m, ((q + 1) * l) / m]);
            }
            gaps.sort((o, o2) => o[0] - o2[0]);
            gaps.push([l, l]);
            let from = 0;
            for (const g of gaps) {
              if (g[0] - from > 0.05) {
                const x0 = ax + (dx / l) * from;
                const y0 = ay + (dy / l) * from;
                const x1 = ax + (dx / l) * g[0];
                const y1 = ay + (dy / l) * g[0];
                const ox = nx * WALL_DIRT;
                const oy = ny * WALL_DIRT;
                // (beside a passage the land comes down to the dropped kerb: the strip follows it)
                const steps = segmentSteps(x0 + ox, y0 + oy, x1 + ox, y1 + oy, boxes, 0.4);
                let a = -1;
                for (const t of steps) {
                  const x = x0 + (x1 - x0) * t;
                  const y = y0 + (y1 - y0) * t;
                  const u = s + from + (g[0] - from) * t;
                  const w = vtx(x, y, u, 0);
                  vtx(x + ox, y + oy, u, 1);
                  if (a >= 0) {
                    if (side > 0) out.quad(0, a, a + 1, w + 1, w);
                    else out.quad(0, a, w, w + 1, a + 1);
                  }
                  a = w;
                }
                last = a + 1;
              }
              else if (g[0] === l) last = -1; // a passage runs to the corner
              from = Math.max(from, g[1]);
            }
            stats.grime = (stats.grime || 0) + l;
          }
          px = nx;
          py = ny;
          s += l;
        }
      }
    }
  }

  /* ---- oil where cars stand: parking areas */
  for (let q = 0; q < (tile.areas || []).length; q++) {
    const a = tile.areas[q];
    if (!a || a.k !== 'parking' || !a.p || !a.p[0] || a.p[0].length < 6) continue;
    const ring = a.p[0];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let k = 0; k < ring.length; k += 2) {
      minX = Math.min(minX, ring[k]);
      maxX = Math.max(maxX, ring[k]);
      minY = Math.min(minY, ring[k + 1]);
      maxY = Math.max(maxY, ring[k + 1]);
    }
    const rnd = rng(tileKey, 'oil', q);
    const n = Math.min(40, Math.floor((((maxX - minX) * (maxY - minY)) / 1e4 / 45) * density));
    for (let k = 0; k < n; k++) {
      const x = rnd.range(minX, maxX);
      const y = rnd.range(minY, maxY);
      let inside = false;
      for (let i = 0, m = ring.length, j = m - 2; i < m; j = i, i += 2) {
        if (ring[i + 1] > y !== ring[j + 1] > y && x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) inside = !inside;
      }
      if (!inside) continue;
      const r = rnd.range(0.2, 0.55);
      rect(3, x / 100, y / 100, 1, 0, r, r, curb, NEUTRAL, DECAL.STAIN, 0, 0, rnd.int(0, 255), -1, 1, -1, 1);
      stats.stains++;
    }
  }

  const mesh = out.finish(fieldOf(tile));
  stats.triangles = mesh ? mesh.triangles : 0;
  // where each level starts in the index, for anyone who wants to draw the levels apart
  stats.levels = out.idx.map((a) => a.length);
  return { mesh, stats };
}
