/**
 * Stair wells of the pedestrian underpasses (docs/style/street.md 10.5): the map draws a low wall round three
 * sides of a flight of steps that ends under the ground; the passage itself is not in the data. Such a wall
 * becomes the granite parapet of a real well: a hole in the pavement, stairs down, granite sides and the lit
 * doorway of the passage at the foot.
 *
 * `tileWells` finds them; the terrain (geom/terrain.js) cuts the ground and builds the stairs, the lookup data
 * carry them as `wells` for `ctx.world.ground` (`wellHeight`), the barriers make the wall a parapet and the
 * street furniture hangs the door and the sign (`WELL_DOOR`, props/place.js).
 */
import { pointInRing } from '../../core/geo.js';
import { difference, union } from './clipping.js';

/** Steps of the whole flight and the height of one, metres. */
export const WELL_STEPS = 18;
export const WELL_RISER = 0.15;
/** Depth of the floor under the pavement (it lies just above the plane of the far water, which runs under the city). */
export const WELL_DEPTH = WELL_STEPS * WELL_RISER;
/** Depth of a tread. */
const TREAD = 0.32;
/** Landing half way down, where the well is long enough for one. */
const LANDING = 1.4;
/** Half the thickness of the parapet, which stands on the line of the map. */
export const WELL_WALL = 0.25;
/** The doorway at the foot: width, height, depth of the recess it stands in. */
export const WELL_DOOR = Object.freeze({ w: 2.4, h: 2.2, d: 0.9 });
/** Numbers per well in the lookup data. */
export const WELL_STRIDE = 8;

const LOW = 1.3;

/** Polylines (cm) joined at their common ends. */
function chains(lines) {
  const out = lines.map((l) => l.slice());
  const same = (a, i, b, j) => Math.abs(a[i] - b[j]) < 8 && Math.abs(a[i + 1] - b[j + 1]) < 8;
  const flip = (l) => {
    const r = [];
    for (let k = l.length - 2; k >= 0; k -= 2) r.push(l[k], l[k + 1]);
    return r;
  };
  for (let a = 0; a < out.length; a++) {
    for (let b = a + 1; b < out.length; b++) {
      const A = out[a];
      let B = out[b];
      const ea = A.length - 2;
      const eb = B.length - 2;
      let j = null;
      if (same(A, ea, B, 0)) j = A.concat(B.slice(2));
      else if (same(A, ea, B, eb)) j = A.concat((B = flip(B)).slice(2));
      else if (same(A, 0, B, eb)) j = B.concat(A.slice(2));
      else if (same(A, 0, B, 0)) j = flip(B).concat(A.slice(2));
      if (!j) continue;
      out[a] = j;
      out.splice(b, 1);
      b = a;
    }
  }
  return out;
}

/**
 * @typedef {Object} Well in tile metres (plan, north up)
 * @property {number} x @property {number} y middle of the head of the stairs (the open side)
 * @property {number} dx @property {number} dy unit vector of the way down
 * @property {number} L clear length, head to the wall at the foot @property {number} half half the clear width
 * @property {number} tread depth of a tread @property {number} land depth of the landing half way (0: none)
 * @property {number[]} ring the outline of the hole in centimetres (counter-clockwise)
 * @property {Array<Object>} walls the barriers of the tile that are its parapet
 */

/**
 * The wells of a tile.
 * @param {Object} tile decoded tile
 * @param {number} [T] tile size
 * @returns {Well[]}
 */
export function tileWells(tile, T = 250) {
  const low = (tile.barriers || []).filter((b) => b && !b.wt && !b.br && /^(wall|retaining_wall)$/.test(b.k) && !(b.h > LOW) && !(b.mh > 0) && Array.isArray(b.pl) && b.pl.length >= 4);
  if (!low.length) return [];
  const ways = (tile.ways || []).filter((w) => w && /^(steps|footway|path|pedestrian)$/.test(w.k) && Array.isArray(w.pl) && w.pl.length >= 4);
  if (!ways.length) return [];
  const ends = new Map();
  for (const w of ways) for (const k of [0, w.pl.length - 2]) {
    const key = `${w.pl[k]},${w.pl[k + 1]}`;
    ends.set(key, (ends.get(key) || 0) + 1);
  }
  const through = new Set();
  for (const w of ways) for (let k = 2; k < w.pl.length - 2; k += 2) through.add(`${w.pl[k]},${w.pl[k + 1]}`);
  const wells = [];
  for (const c of chains(low.map((b) => b.pl))) {
    const m = c.length / 2;
    if (m < 4 || m > 7) continue;
    // the side at the foot: between the two corners that leave the longest arms
    const P = (k) => [c[2 * k] / 100, c[2 * k + 1] / 100];
    let best = null;
    for (let a = 1; a < m - 1; a++) {
      for (let b = a + 1; b < m - 1; b++) {
        const A = P(a);
        const B = P(b);
        const Z0 = P(0);
        const Z1 = P(m - 1);
        const la = Math.hypot(Z0[0] - A[0], Z0[1] - A[1]);
        const lb = Math.hypot(Z1[0] - B[0], Z1[1] - B[1]);
        const w = Math.hypot(B[0] - A[0], B[1] - A[1]);
        if (la < 4 || lb < 4 || w < 1.7 || w > 9) continue;
        const ax = (Z0[0] - A[0]) / la;
        const ay = (Z0[1] - A[1]) / la;
        const bx = (Z1[0] - B[0]) / lb;
        const by = (Z1[1] - B[1]) / lb;
        if (ax * bx + ay * by < 0.97) continue; // the arms run side by side
        let ox = ax + bx;
        let oy = ay + by;
        const l = Math.hypot(ox, oy);
        ox /= l;
        oy /= l;
        const skew = Math.abs((B[0] - A[0]) * ox + (B[1] - A[1]) * oy) / w;
        if (skew > 0.3) continue;
        // everything between lies on the arms
        let off = 0;
        for (let k = 1; k < m - 1; k++) {
          const q = P(k);
          const n = (o, dx, dy) => Math.abs((q[0] - o[0]) * dy - (q[1] - o[1]) * dx);
          if (k < a) off = Math.max(off, n(A, ax, ay));
          else if (k > b) off = Math.max(off, n(B, bx, by));
          else if (k > a && k < b) off = Math.max(off, n(A, (B[0] - A[0]) / w, (B[1] - A[1]) / w));
        }
        if (off > 0.3) continue;
        const score = Math.min(la, lb);
        if (!best || score > best.score) best = { A, B, ox, oy, la, lb, w, score };
      }
    }
    if (!best) continue;
    const { A, B, ox, oy } = best;
    // across: the clear width between the arms
    const nx = -oy;
    const ny = ox;
    const ta = A[0] * nx + A[1] * ny;
    const tb = B[0] * nx + B[1] * ny;
    const half = Math.abs(tb - ta) / 2 - WELL_WALL;
    const foot = Math.max(Math.min(A[0] * ox + A[1] * oy, Infinity), B[0] * ox + B[1] * oy) + WELL_WALL;
    const head = Math.min(P(0)[0] * ox + P(0)[1] * oy, P(m - 1)[0] * ox + P(m - 1)[1] * oy);
    const L = head - foot;
    if (half < 0.65 || L < 5) continue;
    const mid = (ta + tb) / 2;
    const at = (s, t) => [ox * s + nx * t, oy * s + ny * t];
    // inside the tile, whole
    const outer = [at(foot - 1.6, mid - half - 0.6), at(foot - 1.6, mid + half + 0.6), at(head + 0.6, mid + half + 0.6), at(head + 0.6, mid - half - 0.6)];
    if (outer.some(([x, y]) => x < 0.5 || y < 0.5 || x > T - 0.5 || y > T - 0.5)) continue;
    // steps or a path run down the middle and end blind at the foot
    const ring = [];
    for (const [x, y] of [at(foot, mid - half), at(head, mid - half), at(head, mid + half), at(foot, mid + half)]) ring.push(Math.round(x * 100), Math.round(y * 100));
    let area = 0;
    for (let k = 0, j = 6; k < 8; j = k, k += 2) area += ring[j] * ring[k + 1] - ring[k] * ring[j + 1];
    if (area < 0) ring.splice(0, 8, ring[6], ring[7], ring[4], ring[5], ring[2], ring[3], ring[0], ring[1]);
    let down = false;
    for (const w of ways) {
      const p = w.pl;
      const n = p.length;
      for (const [k, q] of [[0, 2], [n - 2, n - 4]]) {
        const key = `${p[k]},${p[k + 1]}`;
        if ((ends.get(key) || 0) > 1 || through.has(key)) continue;
        const s = (p[k] * ox + p[k + 1] * oy) / 100;
        const t = (p[k] * nx + p[k + 1] * ny) / 100 - mid;
        if (s > foot + 0.5 * L || s < foot - 4.5 || Math.abs(t) > half + 0.6) continue;
        // coming from the open side
        if (((p[q] - p[k]) * ox + (p[q + 1] - p[k + 1]) * oy) / 100 < 0.8) continue;
        down = true;
      }
    }
    if (!down) continue;
    const run = Math.min(L - 0.3, WELL_STEPS * TREAD);
    const land = L - WELL_STEPS * TREAD - 0.5 >= LANDING ? LANDING : 0;
    const h0 = at(head, mid);
    const walls = low.filter((b) => {
      for (let k = 0; k < b.pl.length; k += 2) {
        const s = (b.pl[k] * ox + b.pl[k + 1] * oy) / 100;
        const t = (b.pl[k] * nx + b.pl[k + 1] * ny) / 100 - mid;
        if (Math.abs(t) > half + 0.7 || s < foot - 1) return false;
      }
      return true;
    });
    wells.push({ x: h0[0], y: h0[1], dx: -ox, dy: -oy, L, half, tread: run / WELL_STEPS, land, ring, walls });
  }
  return wells;
}

/**
 * Where a well stands in the carriageway of the map, the pavement goes round it: the ground of the tile is changed
 * in place (every builder of the ground calls this on its own copy, before anything else).
 * @param {Object} tile @param {Well[]} wells
 */
export function wellIslands(tile, wells) {
  const rects = [];
  for (const w of wells) {
    const nx = -w.dy;
    const ny = w.dx;
    const r = [];
    const t = w.half + 2 * WELL_WALL + 0.45;
    for (const [s, q] of [[-0.6, -t], [w.L + 1.2, -t], [w.L + 1.2, t], [-0.6, t]]) r.push(Math.round((w.x + w.dx * s + nx * q) * 100), Math.round((w.y + w.dy * s + ny * q) * 100));
    let hit = false;
    for (const road of tile.roads || []) {
      if (!road || !road.p || !road.p[0]) continue;
      for (let k = 0; k < 8 && !hit; k += 2) hit = pointInRing(r[k], r[k + 1], road.p[0]) && !(road.p.slice(1).some((h) => pointInRing(r[k], r[k + 1], h)));
      if (hit) break;
    }
    if (hit) rects.push([r]);
  }
  if (!rects.length) return;
  const roads = [];
  for (const road of tile.roads || []) {
    if (!road || !road.p) continue;
    for (const p of difference([road.p], rects)) roads.push({ ...road, p });
  }
  tile.roads = roads;
  tile.land = union((tile.land || []).concat(rects));
}

/** The wells as numbers for the lookup data: x, y, dx, dy, L, half, tread, landing. */
export function wellRows(wells) {
  const a = new Float32Array(wells.length * WELL_STRIDE);
  wells.forEach((w, k) => a.set([w.x, w.y, w.dx, w.dy, w.L, w.half, w.tread, w.land], k * WELL_STRIDE));
  return a;
}

/** Depth under the pavement of the stairs at `s` metres from their head. */
export function stairDrop(s, tread, land) {
  const n = WELL_STEPS / 2;
  if (s < n * tread) return (Math.floor(s / tread) + 1) * WELL_RISER;
  const q = s - n * tread;
  if (q < land) return n * WELL_RISER;
  return Math.min(WELL_STEPS, n + Math.floor((q - land) / tread) + 1) * WELL_RISER;
}

/** What the last `wellHeight` that hit a well found: metres left to the wall at its foot. */
export const wellHit = { left: 0 };

/**
 * Height of the ground in a well.
 * @param {Float32Array} rows `wellRows` @param {number} x @param {number} y plan metres in the tile
 * @param {number} curb height of the pavement
 * @returns {number} NaN outside every well
 */
export function wellHeight(rows, x, y, curb) {
  for (let k = 0; k < rows.length; k += WELL_STRIDE) {
    const px = x - rows[k];
    const py = y - rows[k + 1];
    const s = px * rows[k + 2] + py * rows[k + 3];
    if (s < 0 || s > rows[k + 4]) continue;
    const t = py * rows[k + 2] - px * rows[k + 3];
    if (t > rows[k + 5] || t < -rows[k + 5]) continue;
    wellHit.left = rows[k + 4] - s;
    return curb - stairDrop(s, rows[k + 6], rows[k + 7]);
  }
  return NaN;
}
