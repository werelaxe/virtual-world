/**
 * Pedestrian crossings of a tile and the dropped kerbs at their ends (DOM-free: workers, ground query, tests).
 *
 * docs/style/street.md 9.2 and 9.3: a zebra is as wide as the crossing (4 m on tier C, 6 on tier B, 8 on the
 * parade streets); at both ends the granite kerb comes down to 0.015 - 0.04 over the width of the zebra and
 * rises back over 1 m on each side, and the pavement behind it slopes up to the full kerb height.
 *
 * One crossing list feeds the zebra and tactile paving of the street decals (src/world/roads/street.js), the
 * ramped land and kerb faces of the ground mesh (src/world/geom/terrain.js) and the heights of
 * `ctx.world.ground`, so the three always agree.
 *
 * A ramp is stored flat, `RAMP_STRIDE` numbers each, in tile metres (x east, y north):
 * `kx, ky` the point where the crossing meets the kerb, `ux, uy` the unit direction of the kerb there (the land
 * on its left), `half` half the width of the dropped stretch (half the zebra).
 */
import { distSqToSegment } from '../../core/geo.js';
import { isDrivable, wayTier } from './surfaces.js';

/** Height of the kerb at a crossing above the roadway, metres. */
export const RAMP_LOW = 0.03;
/** Depth of the sloped pavement behind a dropped kerb, metres. */
export const RAMP_DEPTH = 1.2;
/** Length over which the kerb rises back on each side of the dropped stretch, metres. */
export const RAMP_FLARE = 1.0;
/** Numbers per ramp in a flat ramp array. */
export const RAMP_STRIDE = 5;

/**
 * Width of a zebra (the length of its stripes) by the tier of the street (street.md 9.2, 1.14.1).
 * @param {string} tier
 * @returns {number} metres
 */
export function zebraLength(tier) {
  return tier === 'A' ? 8 : tier === 'B' ? 6 : 4;
}

/**
 * @typedef {Object} Crossing
 * @property {Object} p the `crossing` prop of the data format
 * @property {number} x @property {number} y centre, tile metres
 * @property {number} tx @property {number} ty unit direction of the road
 * @property {number} zl width of the zebra along the road (the length of its stripes), metres
 * @property {number} wRoad width of the roadway, metres
 * @property {boolean} sg signalised
 * @property {Object|null} way the nearest drivable Way of the data format, if any within 4 m
 * @property {string} tier street.md 2.1 tier of that way ('C' without one)
 * @property {boolean} plaza inside one of the city's plazas: no zebra, no ramp
 * @property {number[]} ends indices into the ramp array of the ramps at the two ends (only those found)
 */

/**
 * The crossings of a tile.
 * @param {Object} tile decoded Tile of the data format
 * @param {{tileSize?: number, i: number, j: number, special?: import('../geom/terrain.js').GroundSpecial|null}} opts
 * @returns {Crossing[]}
 */
export function tileCrossings(tile, opts) {
  const T = opts.tileSize || 250;
  const e0 = opts.i * T;
  const n0 = opts.j * T;
  const special = opts.special || null;
  const parade = [];
  for (const pl of (special && special.parade) || []) {
    let near = false;
    for (let k = 1; k + 1 < pl.length && !near; k += 2) near = pl[k] > e0 - 60 && pl[k] < e0 + T + 60 && pl[k + 1] > n0 - 60 && pl[k + 1] < n0 + T + 60;
    if (near) parade.push(pl);
  }
  const onParade = (x, y) => {
    for (const pl of parade) {
      for (let k = 1; k + 3 < pl.length; k += 2) if (distSqToSegment(e0 + x, n0 + y, pl[k], pl[k + 1], pl[k + 2], pl[k + 3]) < 9) return true;
    }
    return false;
  };
  const inPlaza = (x, y) => {
    for (const z of (special && special.plazas) || []) {
      const r = z.ring;
      let inside = false;
      for (let a = 0, n = r.length, b = n - 2; a < n; b = a, a += 2) {
        if (r[a + 1] > n0 + y !== r[b + 1] > n0 + y && e0 + x < ((r[b] - r[a]) * (n0 + y - r[a + 1])) / (r[b + 1] - r[a + 1]) + r[a]) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  };
  const ways = (tile.ways || []).filter((w) => w && Array.isArray(w.pl) && w.pl.length >= 4 && isDrivable(w.k));
  const out = [];
  for (const p of tile.props || []) {
    if (!p || p.k !== 'crossing') continue;
    const x = p.x / 100;
    const y = p.y / 100;
    let way = null;
    let best = 16; // 4 m, squared
    for (const w of ways) {
      const pl = w.pl;
      for (let k = 0; k + 3 < pl.length; k += 2) {
        const d = distSqToSegment(x, y, pl[k] / 100, pl[k + 1] / 100, pl[k + 2] / 100, pl[k + 3] / 100);
        if (d < best) {
          best = d;
          way = w;
        }
      }
    }
    let tier = 'C';
    if (way) {
      // the middle of the way decides whether it is a parade street, as for its markings
      const pl = way.pl;
      let L = 0;
      for (let k = 0; k + 3 < pl.length; k += 2) L += Math.hypot(pl[k + 2] - pl[k], pl[k + 3] - pl[k + 1]);
      let s = L / 2;
      let mx = pl[0];
      let my = pl[1];
      for (let k = 0; k + 3 < pl.length; k += 2) {
        const l = Math.hypot(pl[k + 2] - pl[k], pl[k + 3] - pl[k + 1]);
        if (s <= l || k + 4 >= pl.length) {
          const t = l > 0 ? Math.min(1, s / l) : 0;
          mx = pl[k] + (pl[k + 2] - pl[k]) * t;
          my = pl[k + 1] + (pl[k + 3] - pl[k + 1]) * t;
          break;
        }
        s -= l;
      }
      tier = wayTier(way, parade.length > 0 && onParade(mx / 100, my / 100));
    }
    const b = ((p.d || 0) * Math.PI) / 180;
    out.push({
      p,
      x,
      y,
      tx: Math.sin(b),
      ty: Math.cos(b),
      zl: zebraLength(tier),
      wRoad: p.w > 0 ? p.w : way && way.w > 0 ? way.w : 6,
      sg: !!p.sg,
      way,
      tier,
      plaza: inPlaza(x, y),
      ends: [],
    });
  }
  return out;
}

/**
 * Find where every crossing meets a kerb and make a ramp there. Crossings on bridges, in plazas and those whose
 * ramp would reach beyond the tile get none.
 * @param {Crossing[]} crossings from `tileCrossings` (their `ends` are filled in)
 * @param {Array<{pts: number[], yard: boolean}>} kerbs kerb lines of the tile (`kerbLines` of geom/terrain.js),
 *   tile metres, land on the left
 * @param {number} tileSize metres
 * @returns {Float32Array} ramps, `RAMP_STRIDE` numbers each
 */
export function crossingRamps(crossings, kerbs, tileSize) {
  const T = tileSize;
  const out = [];
  for (const c of crossings) {
    if (c.plaza || (c.way && c.way.br)) continue;
    const nx = -c.ty;
    const ny = c.tx;
    const reach = c.wRoad / 2 + 2.5;
    for (const side of [1, -1]) {
      // the first kerb the line of the crossing meets on this side
      const dx = nx * side;
      const dy = ny * side;
      let bestT = reach;
      let hit = null;
      for (const kl of kerbs) {
        if (kl.yard) continue;
        const pts = kl.pts;
        for (let k = 0; k + 3 < pts.length; k += 2) {
          const ax = pts[k];
          const ay = pts[k + 1];
          const ex = pts[k + 2] - ax;
          const ey = pts[k + 3] - ay;
          const den = dx * ey - dy * ex;
          if (Math.abs(den) < 1e-9) continue;
          const wx = ax - c.x;
          const wy = ay - c.y;
          const t = (wx * ey - wy * ex) / den; // along the crossing
          const u = (wx * dy - wy * dx) / den; // along the kerb segment
          if (t <= 0 || t >= bestT || u < 0 || u > 1) continue;
          const l = Math.hypot(ex, ey);
          // the land must lie ahead: the kerb line runs with the land on its left
          if ((-ey / l) * dx + (ex / l) * dy <= 0) continue;
          bestT = t;
          hit = [ax + ex * u, ay + ey * u, ex / l, ey / l];
        }
      }
      if (!hit) continue;
      const half = c.zl / 2;
      const r = half + RAMP_FLARE + 0.5;
      // the whole ramp must lie in this tile: the neighbour does not know the crossing
      if (hit[0] - r < 0.5 || hit[1] - r < 0.5 || hit[0] + r > T - 0.5 || hit[1] + r > T - 0.5) continue;
      c.ends.push(out.length / RAMP_STRIDE);
      out.push(hit[0], hit[1], hit[2], hit[3], half);
    }
  }
  return Float32Array.from(out);
}

/** How far a yard entrance slopes the pavement beside it when no wall ends the pavement, metres. */
const MOUTH_DEPTH = 4;
/** A mouth is only looked for where the driveway leaves the street at more than about 35 degrees. */
const MOUTH_SIN = 0.57;
const YARD_WAY = new Set(['service', 'living_street', 'track']);

/**
 * @typedef {Object} Mouth where a yard entrance crosses the kerb line of a street
 * @property {number} x @property {number} y the middle of the mouth on the kerb line, tile metres
 * @property {number} ux @property {number} uy unit direction of the kerb line
 * @property {number} dx @property {number} dy unit direction of the driveway, away from the street
 * @property {number} side 1 when the driveway lies to the left of (ux, uy), else -1
 * @property {number} half half the width of the mouth along the kerb line
 * @property {number} hw half the width of the driveway
 * @property {number} depth how far the pavement reaches along the driveway
 */

/**
 * The yard entrances of a tile: ends of yard lanes (service, living street) that lie on the carriageway of a street.
 * street.md 9.3: the kerb is lowered at the carriage arches and the pavement slopes to it.
 * @param {Object} tile decoded Tile of the data format
 * @returns {Mouth[]}
 */
export function drivewayMouths(tile) {
  const streets = [];
  const yards = [];
  for (const w of tile.ways || []) {
    if (!w || !Array.isArray(w.pl) || w.pl.length < 4 || w.br || !isDrivable(w.k)) continue;
    if (YARD_WAY.has(w.k)) yards.push(w);
    else if (!w.tn) streets.push(w);
  }
  const out = [];
  for (const w of yards) {
    const n = w.pl.length >> 1;
    for (const at of [0, n - 1]) {
      const ex = w.pl[2 * at];
      const ey = w.pl[2 * at + 1];
      let st = null;
      let k0 = 0;
      let best = 900; // 0.3 m, squared (centimetres)
      for (const s of streets) {
        for (let k = 0; k + 3 < s.pl.length; k += 2) {
          const d = distSqToSegment(ex, ey, s.pl[k], s.pl[k + 1], s.pl[k + 2], s.pl[k + 3]);
          if (d < best) {
            best = d;
            st = s;
            k0 = k;
          }
        }
      }
      if (!st) continue;
      const sx = st.pl[k0 + 2] - st.pl[k0];
      const sy = st.pl[k0 + 3] - st.pl[k0 + 1];
      const sl = Math.hypot(sx, sy);
      if (!(sl > 1)) continue;
      const ux = sx / sl;
      const uy = sy / sl;
      const half = (st.w > 0 ? st.w : 4) / 2;
      // walk along the driveway to where it leaves the carriageway
      const step = at === 0 ? 1 : -1;
      let run = 0;
      for (let q = at; q + step >= 0 && q + step < n; q += step) {
        const ax = w.pl[2 * q] / 100;
        const ay = w.pl[2 * q + 1] / 100;
        let dx = w.pl[2 * (q + step)] / 100 - ax;
        let dy = w.pl[2 * (q + step) + 1] / 100 - ay;
        const l = Math.hypot(dx, dy);
        if (l < 0.01) continue;
        dx /= l;
        dy /= l;
        const px = ax - ex / 100;
        const py = ay - ey / 100;
        const d0 = px * -uy + py * ux; // left of the street
        const rate = dx * -uy + dy * ux;
        const side = d0 + rate * l >= 0 ? 1 : -1;
        const t = Math.abs(rate) > 1e-6 ? (side * half - d0) / rate : -1;
        run += l;
        if (!(t >= 0 && t <= l)) continue;
        if (Math.abs(rate) < MOUTH_SIN) break;
        const hw = (w.w > 0 ? w.w : 4) / 2;
        // to the wall: a mouth way ends where the passage through the house begins
        let left = l - t;
        for (let z = q + step; z + step >= 0 && z + step < n; z += step) left += Math.hypot(w.pl[2 * (z + step)] - w.pl[2 * z], w.pl[2 * (z + step) + 1] - w.pl[2 * z + 1]) / 100;
        if (left < 0.8) break;
        out.push({ x: ax + dx * t, y: ay + dy * t, ux, uy, dx, dy, side, half: hw / Math.abs(rate), hw, depth: left < 9 ? left : MOUTH_DEPTH });
        break;
      }
    }
  }
  return out;
}

/** The slopes of the pavement on both sides of the mouths: ramps along the edges of the driveway. */
function mouthRamps(mouths, T) {
  const out = [];
  for (const m of mouths) {
    const half = m.depth / 2;
    for (const s of [1, -1]) {
      // `s` 1: the land to the left of the driveway; the direction of a ramp has its land on the left
      const kx = m.x + m.dx * half - m.dy * m.hw * s;
      const ky = m.y + m.dy * half + m.dx * m.hw * s;
      const r = half + RAMP_FLARE + 0.5;
      if (kx - r < 0.5 || ky - r < 0.5 || kx + r > T - 0.5 || ky + r > T - 0.5) continue;
      out.push(kx, ky, m.dx * s, m.dy * s, half);
    }
  }
  return out;
}

/**
 * All the dropped kerbs of a tile: at the crossings and beside the yard entrances. The ground mesh, the street decals
 * and the ground heights all use this one list.
 * @param {Object} tile @param {Crossing[]} crossings @param {Array} kerbs kerb lines of the tile @param {number} tileSize
 * @returns {{ramps: Float32Array, crossingCount: number, mouths: Mouth[]}} the ramps of the crossings come first
 */
export function tileRamps(tile, crossings, kerbs, tileSize) {
  const a = crossings.length ? crossingRamps(crossings, kerbs, tileSize) : new Float32Array(0);
  const mouths = drivewayMouths(tile);
  const b = mouthRamps(mouths, tileSize);
  const ramps = new Float32Array(a.length + b.length);
  ramps.set(a);
  ramps.set(b, a.length);
  return { ramps, crossingCount: a.length / RAMP_STRIDE, mouths };
}

/**
 * Height of the land at a point, given the ramps of its tile: `curb` away from every ramp, down to `RAMP_LOW` at
 * the dropped kerbs.
 * @param {ArrayLike<number>} ramps flat ramp array
 * @param {number} x @param {number} y tile metres (y north)
 * @param {number} curb kerb height
 * @returns {number}
 */
export function rampHeight(ramps, x, y, curb) {
  let f = 1;
  for (let o = 0; o + RAMP_STRIDE <= ramps.length; o += RAMP_STRIDE) {
    const px = x - ramps[o];
    const py = y - ramps[o + 1];
    const ux = ramps[o + 2];
    const uy = ramps[o + 3];
    const half = ramps[o + 4];
    const u = Math.abs(px * ux + py * uy) - half;
    const v = -px * uy + py * ux; // into the land
    if (u > RAMP_FLARE || v > RAMP_DEPTH || v < -1) continue;
    const g = Math.max(Math.max(0, v) / RAMP_DEPTH, Math.max(0, u) / RAMP_FLARE);
    if (g < f) f = g;
  }
  return f >= 1 ? curb : RAMP_LOW + (curb - RAMP_LOW) * f;
}

/**
 * The outlines of the ramps as polygons for clipping (integer tile centimetres, counter-clockwise): per ramp
 * the dropped middle and the two flares, so that the pieces cut out of the land have vertices where the slope
 * changes.
 * @param {ArrayLike<number>} ramps
 * @returns {number[][][]} polygons (one ring each)
 */
export function rampPolygons(ramps) {
  const polys = [];
  for (let o = 0; o + RAMP_STRIDE <= ramps.length; o += RAMP_STRIDE) {
    const kx = ramps[o];
    const ky = ramps[o + 1];
    const ux = ramps[o + 2];
    const uy = ramps[o + 3];
    const half = ramps[o + 4];
    const vx = -uy;
    const vy = ux;
    const v0 = -0.6; // a little into the roadway: the cut follows the kerb line exactly
    const v1 = RAMP_DEPTH;
    const box = (u0, u1) => {
      const ring = [];
      for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) ring.push(Math.round((kx + ux * u + vx * v) * 100), Math.round((ky + uy * u + vy * v) * 100));
      polys.push([ring]);
    };
    box(-half - RAMP_FLARE, -half);
    box(-half, half);
    box(half, half + RAMP_FLARE);
  }
  return polys;
}

/**
 * A polyline with extra points every `step` metres on the stretches that pass a ramp, so that what is laid along
 * it (kerb stones) can follow the dropped kerb.
 * @param {number[]} pts flat points, tile metres
 * @param {ArrayLike<number>} boxes from `rampBoxes`
 * @param {number} [step] metres
 * @param {(x: number, y: number) => number} [hOf] height of the land: of the extra points only those stay where it
 *   bends (to 2 mm), which is four or five a ramp instead of forty
 * @returns {number[]} flat points (the input itself when nothing had to change)
 */
export function densifyNearRamps(pts, boxes, step = 0.25, hOf = null) {
  if (!boxes.length) return pts;
  let out = null;
  for (let k = 0; k + 3 < pts.length; k += 2) {
    const ax = pts[k];
    const ay = pts[k + 1];
    const bx = pts[k + 2];
    const by = pts[k + 3];
    const ts = segmentSteps(ax, ay, bx, by, boxes, step);
    if (ts.length <= 2) {
      if (out) out.push(bx, by);
      continue;
    }
    if (!out) out = pts.slice(0, k + 2);
    const hs = hOf ? ts.map((t) => hOf(ax + (bx - ax) * t, ay + (by - ay) * t)) : null;
    let from = 0;
    for (let s = 1; s < ts.length; s++) {
      // may the stretch from the last point kept run on past this one?
      let on = hs !== null && s + 1 < ts.length;
      for (let q = from + 1; on && q <= s; q++) on = Math.abs(hs[from] + ((hs[s + 1] - hs[from]) * (ts[q] - ts[from])) / (ts[s + 1] - ts[from]) - hs[q]) < 0.002;
      if (on) continue;
      from = s;
      out.push(ax + (bx - ax) * ts[s], ay + (by - ay) * ts[s]);
    }
  }
  return out || pts;
}

/**
 * Where to put vertices along a segment so that the stretches inside ramp boxes are no longer than `step`:
 * parameters `0 = t0 < t1 < ... = 1`, just `[0, 1]` for a segment that passes no ramp.
 * @param {number} ax @param {number} ay @param {number} bx @param {number} by tile metres
 * @param {ArrayLike<number>} boxes from `rampBoxes`
 * @param {number} [step] metres
 * @returns {number[]}
 */
export function segmentSteps(ax, ay, bx, by, boxes, step = 0.25) {
  const dx = bx - ax;
  const dy = by - ay;
  const spans = [];
  for (let b = 0; b < boxes.length; b += 4) {
    // Liang-Barsky: the part of the segment inside the box
    let t0 = 0;
    let t1 = 1;
    const clip = (p, q) => {
      if (Math.abs(p) < 1e-12) return q >= 0;
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
      return true;
    };
    if (clip(-dx, ax - boxes[b]) && clip(dx, boxes[b + 2] - ax) && clip(-dy, ay - boxes[b + 1]) && clip(dy, boxes[b + 3] - ay) && t1 > t0) spans.push([t0, t1]);
  }
  if (!spans.length) return [0, 1];
  spans.sort((p, q) => p[0] - q[0]);
  const L = Math.hypot(dx, dy) || 1;
  const ts = [0];
  let k = 0;
  while (k < spans.length) {
    let [s0, s1] = spans[k++];
    while (k < spans.length && spans[k][0] <= s1) s1 = Math.max(s1, spans[k++][1]);
    if (s0 > ts[ts.length - 1] + 1e-9) ts.push(s0);
    const m = Math.max(1, Math.ceil(((s1 - s0) * L) / step));
    for (let q = 1; q <= m; q++) ts.push(s0 + ((s1 - s0) * q) / m);
  }
  if (ts[ts.length - 1] < 1 - 1e-9) ts.push(1);
  return ts;
}

/**
 * Bounding boxes of the ramps in tile metres, `[minX, minY, maxX, maxY]` each, flat.
 * @param {ArrayLike<number>} ramps
 * @returns {Float32Array}
 */
export function rampBoxes(ramps) {
  const n = Math.floor(ramps.length / RAMP_STRIDE);
  const out = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    const o = k * RAMP_STRIDE;
    const r = ramps[o + 4] + RAMP_FLARE + RAMP_DEPTH + 0.6;
    out[k * 4] = ramps[o] - r;
    out[k * 4 + 1] = ramps[o + 1] - r;
    out[k * 4 + 2] = ramps[o] + r;
    out[k * 4 + 3] = ramps[o + 1] + r;
  }
  return out;
}
