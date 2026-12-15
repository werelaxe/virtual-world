/**
 * Everything that lies flat on the ground of a street, for one tile, as ONE decal mesh (DOM-free: runs in a
 * worker and in node): kerb stones and gutters, the paved bed and the rails of tram tracks, painted markings
 * (lane and centre lines, zebras, stop lines, arrows, the letter of a bus lane, parking bays, the zigzag of a
 * stop, speed bumps), tactile paving, manhole covers, hatches and storm gratings, oil stains.
 *
 * All of it is derived from the baked data (docs/data-format.md): `ways` (class, lanes, width, one-way),
 * `rails`, `props` (`crossing`, `signal`, `stop`, `bump`, `manhole`), the kerb lines of the land, and from the
 * numbers of docs/style/street.md 9.2 - 9.7. Everything random is seeded from OSM ids and the tile key.
 *
 * Vertex layout (tile-local metres, x east, y up, z south): `position` Float32 x3, `normal` Int8 x3, `color`
 * Uint8 x3 (linear), `uv` Float32 x2 (pattern coordinates, see `DECAL`), `aGround` Uint8 x4: x = `DECAL` type,
 * y = variant, z = wear 0..255, w = seed. Triangles are sorted by decal level (bed and kerbs, paint, things set
 * into the road, stains), so the single mesh draws in the right order without writing depth.
 */
import { closestOnPolyline, distSqToSegment } from '../../core/geo.js';
import { hashFloat, rng } from '../../core/rng.js';
import { hexToRgb, srgbToLinearByte, KERB_COLOR } from '../palette.js';
import { buildPolyGrid, classify } from '../geom/grid.js';
import { kerbLines } from '../geom/terrain.js';
import { deckProfile } from '../bridges.js';
import { isDrivable, wayTier } from './surfaces.js';

/**
 * Decal types of `aGround.x`, with the meaning of `uv` and of the variant `aGround.y`.
 * @enum {number}
 */
export const DECAL = Object.freeze({
  /** Top of the kerb stones. uv: metres along, 0 (roadway edge) .. 1 across. */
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
  /** Oil stain. uv: -1..1. */
  STAIN: 10,
  /** Ballast and sleepers of a railway track. uv: metres along, metres across. */
  BALLAST: 11,
  /** Speed bump. uv: metres across the road, 0..1 along. */
  BUMP: 12,
});

/** Dash patterns of `DECAL.LINE`: [stroke, gap] in metres (GOST R 51256, docs/style/street.md 9.2). */
export const DASH = Object.freeze([
  [0, 0], // 0: solid (1.1)
  [3, 9], // 1: 1.5 on main streets
  [1, 3], // 2: 1.5 on side streets
  [6, 2], // 3: 1.6 approach line
  [0.5, 0.5], // 4: 1.7 through a junction
]);

/** Track gauge, metres. */
export const GAUGE = 1.524;

const WHITE = lin('#e6e4da');
const YELLOW = lin('#e9b000');
const GRANITE = lin(KERB_COLOR);
const IRON = lin('#2e2a27');
const STEEL = lin('#b8b8b4');
const NEUTRAL = [255, 255, 255];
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

  finish() {
    const n = this.n;
    if (!n) return null;
    const position = Float32Array.from(this.pos);
    const normal = new Int8Array(n * 3);
    for (let k = 0; k < n; k++) normal[k * 3 + 1] = 127;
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
 * A polyline moved sideways: positive `off` to the left of its direction. Corners are mitred (the mitre is
 * capped at 2.5 times the offset).
 * @param {number[]} pts flat @param {number} off @param {boolean} [closed]
 * @returns {number[]} flat, as many points as `pts`
 */
export function offsetPolyline(pts, off, closed = false) {
  const n = pts.length >> 1;
  const out = new Array(n * 2);
  for (let k = 0; k < n; k++) {
    let p = k - 1;
    let q = k + 1;
    if (closed) {
      p = (p + n) % n;
      q %= n;
    }
    let ax = 0;
    let ay = 0;
    let bx = 0;
    let by = 0;
    if (p >= 0) {
      const l = Math.hypot(pts[2 * k] - pts[2 * p], pts[2 * k + 1] - pts[2 * p + 1]) || 1;
      ax = (pts[2 * k] - pts[2 * p]) / l;
      ay = (pts[2 * k + 1] - pts[2 * p + 1]) / l;
    }
    if (q < n) {
      const l = Math.hypot(pts[2 * q] - pts[2 * k], pts[2 * q + 1] - pts[2 * k + 1]) || 1;
      bx = (pts[2 * q] - pts[2 * k]) / l;
      by = (pts[2 * q + 1] - pts[2 * k + 1]) / l;
    }
    if (p < 0) {
      ax = bx;
      ay = by;
    }
    if (q >= n) {
      bx = ax;
      by = ay;
    }
    // left normals of the two edges, and their mitre
    const d = 1 + (-ay * -by + ax * bx);
    let mx = -ay - by;
    let my = ax + bx;
    const k2 = d > 0.32 ? 1 / d : 1 / 0.32;
    mx *= k2;
    my *= k2;
    out[2 * k] = pts[2 * k] + mx * off;
    out[2 * k + 1] = pts[2 * k + 1] + my * off;
  }
  return out;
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

  /* ---- what lies where: 1 roadway, 2 water, 0 land */
  const polys = [];
  const kinds = [];
  for (const r of tile.roads || []) if (r && r.p && r.p[0] && r.p[0].length >= 6) (polys.push(r.p), kinds.push(1));
  for (const w of tile.water || []) if (w && w.p && w.p[0] && w.p[0].length >= 6) (polys.push(w.p), kinds.push(2));
  const grid = buildPolyGrid(S, 64, polys);
  const kindAt = (x, y) => {
    if (x < 0 || y < 0 || x > T || y > T) return -1;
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
   * `hOf`: height, a number or a function of the plan point of the axis.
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
      const h = typeof hOf === 'function' ? hOf(pts[2 * k], pts[2 * k + 1]) : hOf;
      const i0 = out.v(a[2 * k], a[2 * k + 1], h, s, v0, c, type, variant, wear, seed);
      out.v(b[2 * k], b[2 * k + 1], h, s, v1, c, type, variant, wear, seed);
      // counter-clockwise seen from above when o0 is to the left of o1
      if (prev >= 0) out.quad(level, prev, prev + 1, i0 + 1, i0);
      prev = i0;
    }
  };
  /** A rectangle centred at (x, y), `along` its unit direction, half sizes `hl` along and `hw` across. */
  const rect = (level, x, y, tx, ty, hl, hw, h, c, type, variant, wear, seed, u0, u1, v0, v1) => {
    const nx = -ty;
    const ny = tx;
    const i0 = out.v(x - tx * hl - nx * hw, y - ty * hl - ny * hw, h, u0, v0, c, type, variant, wear, seed);
    out.v(x + tx * hl - nx * hw, y + ty * hl - ny * hw, h, u1, v0, c, type, variant, wear, seed);
    out.v(x + tx * hl + nx * hw, y + ty * hl + ny * hw, h, u1, v1, c, type, variant, wear, seed);
    out.v(x - tx * hl + nx * hw, y - ty * hl + ny * hw, h, u0, v1, c, type, variant, wear, seed);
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

  /* ---- kerbs and gutters */
  const kerbs = kerbLines(tile, { tileSize: T, special, i: opts.i, j: opts.j });
  let kerbRun = hashFloat(tileKey, 'grate') * 40;
  for (let q = 0; q < kerbs.length; q++) {
    const line = kerbs[q];
    if (line.yard) continue;
    const cum = cumulative(line.pts);
    const L = cum[cum.length - 1];
    stats.kerb += L;
    const seed = Math.floor(hashFloat(tileKey, 'kerb', q) * 255);
    const s0 = hashFloat(tileKey, 'kerbs', q) * 50;
    ribbon(0, line.pts, s0, 0.15, 0, 1, 0, curb, GRANITE, DECAL.KERB, 0, 0, seed, line.closed);
    ribbon(0, line.pts, s0, 0, -0.42, 0, 1, 0, NEUTRAL, DECAL.GUTTER, 0, 0, seed, line.closed);
    // storm gratings: every 40-60 m of kerb (street.md 9.7)
    const rnd = rng(tileKey, 'grating', q);
    for (let s = 50 - kerbRun; s < L - 1; s += rnd.range(40, 60) / Math.max(0.25, density)) {
      if (s < 1) continue;
      const p = pointAt(line.pts, cum, s);
      // the roadway is on the right of a kerb line
      const gx = p[0] + p[3] * 0.25;
      const gy = p[1] - p[2] * 0.25;
      if (kindAt(gx, gy) !== 1) continue;
      rect(2, gx, gy, p[2], p[3], 0.4, 0.2, 0, IRON, DECAL.COVER, 2, 0, rnd.int(0, 255), -1, 1, -1, 1);
      stats.gratings++;
    }
    kerbRun = (kerbRun + L) % 50;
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
    const st = { w, pl, cum, L: cum[cum.length - 1], tier, width, lanes: Math.max(1, w.ln | 0), oneway: w.ow || 0, br: w.br || 0, cuts: [], crossings: [], plaza: inPlaza(mid[0], mid[1]) };
    streets.push(st);
    if (tier === 'D') continue;
    const n = pl.length >> 1;
    for (let k = 0; k < n; k++) {
      const key = `${w.pl[2 * k]}_${w.pl[2 * k + 1]}`;
      let e = nodes.get(key);
      if (!e) nodes.set(key, (e = { count: 0, half: 0 }));
      e.count += k === 0 || k === n - 1 ? 1 : 2;
      e.half = Math.max(e.half, width / 2);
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
  for (const p of tile.props || []) {
    if (!p || p.k !== 'crossing') continue;
    const x = p.x / 100;
    const y = p.y / 100;
    const hitWay = nearest(x, y, 4, null);
    const st = hitWay ? hitWay.st : null;
    const tier = st ? st.tier : 'C';
    const zl = tier === 'A' ? 8 : tier === 'B' ? 6 : 4; // length of the stripes: the width of the crossing
    const b = ((p.d || 0) * Math.PI) / 180;
    const tx = Math.sin(b);
    const ty = Math.cos(b);
    const wRoad = p.w > 0 ? p.w : st ? st.width : 6;
    const seed = Math.floor(hashFloat(tileKey, 'zebra', p.x, p.y) * 255);
    const wear = Math.floor(hashFloat(tileKey, 'zwear', p.x, p.y) * 200);
    const yellow = !p.sg && hashFloat(tileKey, 'zy', p.x, p.y) < 0.6 ? 1 : 0;
    const h = st && st.br && decks.has(st.br) ? decks.get(st.br)(x, y) : 0;
    if (!st || !st.plaza) {
      rect(1, x, y, tx, ty, zl / 2, wRoad / 2 + 0.05, h, WHITE, DECAL.ZEBRA, yellow, wear, seed, -zl / 2, zl / 2, -wRoad / 2 - 0.05, wRoad / 2 + 0.05);
      stats.zebras++;
      // tactile bands behind the kerb at both ends (street.md 9.3)
      for (const side of [-1, 1]) {
        const cx = x - ty * side * (wRoad / 2 + 0.55);
        const cy = y + tx * side * (wRoad / 2 + 0.55);
        if (kindAt(cx, cy) !== 0 || (st && st.br)) continue;
        rect(0, cx, cy, tx, ty, Math.min(zl, 4) / 2, 0.3, curb, YELLOW, DECAL.TACTILE, 0, wear, seed, 0, Math.min(zl, 4), 0, 0.6);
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
    const { lanes, width, tier } = st;
    const hw = tier === 'A' ? 0.075 : 0.05;
    const lw = width / lanes;
    const twoWay = !st.oneway;
    if (tier === 'C') {
      if (twoWay && width >= 5.6 && lanes >= 2) for (const f of free) lineAt(st, 0, hw, 2, false, f[0], f[1]);
      continue;
    }
    const centre = twoWay && lanes >= 2 ? Math.floor(lanes / 2) : -1;
    for (let k = 1; k < lanes; k++) {
      const off = width / 2 - k * lw; // lanes counted from the left edge
      for (const f of free) {
        if (k === centre) {
          if (lanes >= 4) {
            lineAt(st, off + 0.11 + hw, hw, 0, false, f[0], f[1]);
            lineAt(st, off - 0.11 - hw, hw, 0, false, f[0], f[1]);
          } else lineAt(st, off, hw, 0, false, f[0], f[1]);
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
        const off = -dir * (width / 2 - lw / 2);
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
    const q = pointAt(st.pl, st.cum, s);
    const lw = st.width / st.lanes;
    // lanes against the polyline are on its left: `back` of them, beyond the centre line at `split`
    const back = st.oneway || st.lanes < 2 ? 0 : Math.floor(st.lanes / 2);
    const split = st.width / 2 - back * lw;
    const whole = st.oneway || st.lanes < 2;
    const own = whole ? st.lanes : dir > 0 ? st.lanes - back : back;
    const lo = whole || dir > 0 ? -st.width / 2 : split;
    const hi = whole || dir < 0 ? st.width / 2 : split;
    const mid = (lo + hi) / 2;
    const wear = Math.floor(30 + hashFloat(tileKey, 'stop', p.x, p.y) * 150);
    rect(1, q[0] - q[3] * mid, q[1] + q[2] * mid, q[2], q[3], 0.2, (hi - lo) / 2 - 0.1, 0, WHITE, DECAL.PAINT, 0, wear, p.x & 255, 0, 0.4, lo, hi);
    stats.stopLines++;
    if (own >= 2 && st.tier !== 'C') {
      for (const back of [7, 27]) {
        const sa = s - dir * (back + 5);
        if (sa < 1 || sa > st.L - 1) continue;
        const a = pointAt(st.pl, st.cum, sa);
        for (let k = 0; k < own; k++) {
          const off = dir > 0 ? -st.width / 2 + (k + 0.5) * lw : st.width / 2 - (k + 0.5) * lw;
          arrow(a[0] - a[3] * off, a[1] + a[2] * off, a[2] * dir, a[3] * dir, 0, wear, p.x & 255, k === 0);
        }
      }
    }
  }

  // Parking bays along the kerbs of the side streets: corner marks of 2 x 6 m bays; oil under the engines.
  for (const st of streets) {
    if (st.tier !== 'C' || !marked(st) || st.br || st.width < 7.5 || hashFloat(st.w.id, 'bays') > 0.55) continue;
    const side = hashFloat(st.w.id, 'bayside') < 0.5 ? 1 : -1;
    const off = side * (st.width / 2 - 2.0);
    const rnd = rng(st.w.id, 'bay');
    const wear = Math.floor(rnd.range(60, 220));
    for (const f of st.free || []) {
      for (let s = f[0] + 4; s < f[1] - 4; s += 6) {
        const p = pointAt(st.pl, st.cum, s);
        const x = p[0] - p[3] * off;
        const y = p[1] + p[2] * off;
        if (kindAt(x, y) !== 1) continue;
        rect(1, x, y, p[2], p[3], 0.5, 0.05, 0, WHITE, DECAL.PAINT, 0, wear, st.w.id & 255, 0, 1, 0, 0.1);
        rect(1, x - p[3] * side * 0.4, y + p[2] * side * 0.4, p[2], p[3], 0.05, 0.4, 0, WHITE, DECAL.PAINT, 0, wear, st.w.id & 255, 0, 0.1, 0, 0.8);
        stats.bays++;
        if (rnd.next() < 0.3 * density) {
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
      ribbon(0, pts, s0, 1.3, -1.3, 1.3, -1.3, hOf, BED, DECAL.TRACKBED, 0, 0, seed);
      for (const side of [1, -1]) {
        const c = side * (GAUGE / 2 + 0.008);
        // the groove is on the inner side of the head
        ribbon(2, pts, s0, c + 0.05, c - 0.05, side, -side, hOf, STEEL, DECAL.RAIL, 0, 0, seed);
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
  const cover = (x, y, tx, ty, variant, seed) => {
    const k = kindAt(x, y);
    if (k !== 0 && k !== 1) return false;
    const r = variant === 1 ? 0.33 : 0.435;
    rect(2, x, y, tx, ty, r, r, k === 1 ? 0 : curb, IRON, DECAL.COVER, variant, 0, seed, -1, 1, -1, 1);
    stats.covers++;
    return true;
  };
  for (const st of streets) {
    if (st.br || st.w.tn || st.plaza) continue;
    const rate = (st.tier === 'A' || st.tier === 'B' ? 12 : st.tier === 'C' ? 10 : 6) / 100; // both sides, per metre
    const rnd = rng(st.w.id, 'covers', st.w.s0 || 0);
    const n = Math.floor(st.L * rate * density + rnd.next());
    for (let k = 0; k < n; k++) {
      const p = pointAt(st.pl, st.cum, rnd.range(0.5, Math.max(0.6, st.L - 0.5)));
      const onPavement = st.tier !== 'D' && rnd.next() < 0.22;
      const off = onPavement ? (rnd.next() < 0.5 ? -1 : 1) * (st.width / 2 + rnd.range(0.7, 2.0)) : rnd.range(-1, 1) * Math.max(0.3, st.width / 2 - 0.7);
      const x = p[0] - p[3] * off;
      const y = p[1] + p[2] * off;
      if (onPavement && kindAt(x, y) !== 0) continue;
      const variant = rnd.next() < 0.2 ? 1 : 0;
      const a = rnd.range(0, Math.PI);
      const row = rnd.next() < 0.1 ? 3 : 1; // three in a row over a chamber
      for (let q = 0; q < row; q++) cover(x + p[2] * q * 1.25, y + p[3] * q * 1.25, Math.cos(a + q), Math.sin(a + q), variant, rnd.int(0, 255));
    }
  }
  for (const p of tile.props || []) {
    if (p && p.k === 'manhole') cover(p.x / 100, p.y / 100, 1, 0, 0, (p.x * 7 + p.y) & 255);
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

  const mesh = out.finish();
  stats.triangles = mesh ? mesh.triangles : 0;
  // where each level starts in the index, for anyone who wants to draw the levels apart
  stats.levels = out.idx.map((a) => a.length);
  return { mesh, stats };
}
