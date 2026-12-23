/**
 * Benches that stand against a hedge. The map gives a bench as a point 0.4..0.8 m from the hedge's centre line and,
 * where nobody mapped its direction, the pipeline turns it to the nearest footway, which may be the one behind the
 * wall. Drawn as they are, the back of the bench and the people on it would be inside the leaves (Summer Garden: 170
 * benches of 258, the wall at the feet of 27). A bench within `REACH` of a hedge therefore turns its back to it
 * squarely and steps forward until the back is clear of the face. Pure functions, run in the props worker
 * (`props/place.js`).
 */

/** A hedge further than this from the bench has nothing to do with it, m (centre line to the mapped point). */
const REACH = 1.15;
/** The back of a bench behind its middle, with the thickness of a leaf, m. */
const BACK = 0.46;
/** The feet of the people on it before its middle, m. */
const FEET = 0.9;
/** The longest step forward, and to a side, m. */
const STEP = 1.9;
const SIDE = 2.5;

/**
 * The hedges of a tile as segments, tile metres.
 * @param {{barriers?: {k: string, pl?: number[], h?: number}[]}} tile
 * @returns {number[]} x0, y0, x1, y1, half thickness (as `classify.js` draws them), ...
 */
export function hedgeLines(tile) {
  const out = [];
  for (const b of (tile && tile.barriers) || []) {
    if (b.k !== 'hedge' || !b.pl) continue;
    const h = Math.min(2.2, Math.max(0.5, b.h > 0 ? b.h : 1.2));
    const half = Math.max(0.45, (0.5 + h * 0.3) / 2);
    for (let i = 2; i + 1 < b.pl.length; i += 2) out.push(b.pl[i - 2] / 100, b.pl[i - 1] / 100, b.pl[i] / 100, b.pl[i + 1] / 100, half);
  }
  return out;
}

/** Those of the lines that come within r of (x, y). */
function around(lines, x, y, r) {
  const out = [];
  for (let k = 0; k < lines.length; k += 5) {
    const ax = lines[k], ay = lines[k + 1], ex = lines[k + 2] - ax, ey = lines[k + 3] - ay;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-9)));
    if (Math.hypot(x - ax - ex * t, y - ay - ey * t) < r) out.push(ax, ay, lines[k + 2], lines[k + 3], lines[k + 4]);
  }
  return out;
}

/** The line nearest to (x, y): `[distance less the half thickness, distance, dx, dy, tx, ty]`, null without lines. */
function nearest(lines, x, y) {
  let best = null;
  for (let k = 0; k < lines.length; k += 5) {
    const ax = lines[k], ay = lines[k + 1];
    const ex = lines[k + 2] - ax, ey = lines[k + 3] - ay;
    const l2 = ex * ex + ey * ey;
    if (l2 < 1e-6) continue;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / l2));
    const dx = x - ax - ex * t, dy = y - ay - ey * t;
    const d = Math.hypot(dx, dy), g = d - lines[k + 4];
    if (!best || g < best[0]) best = [g, d, dx, dy, ex / Math.sqrt(l2), ey / Math.sqrt(l2)];
  }
  return best;
}

/** Whether the way from a to b crosses a hedge. */
function crosses(lines, ax, ay, bx, by) {
  const side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  for (let k = 0; k < lines.length; k += 5) {
    const cx = lines[k], cy = lines[k + 1], dx = lines[k + 2], dy = lines[k + 3];
    if (side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0) return true;
  }
  return false;
}

/** A bench that stands, as a line for `taken`. */
export function benchLine(x, y, fx, fy, L) {
  return [x - (fy * L) / 2, y + (fx * L) / 2, x + (fy * L) / 2, y - (fx * L) / 2, 0.6];
}

/**
 * The place and the facing of a bench by a hedge: the nearest place where neither its back nor the feet of the people
 * on it touch a hedge, straight forward if that will do, along the hedge out of a corner if not.
 * @param {number[]} lines `hedgeLines` @param {number} x @param {number} y tile metres
 * @param {number} fx @param {number} fy unit facing (east, north) @param {number[]} lengths of the bench, m: the
 *   one it should be, then a shorter one for a pocket too narrow for that
 * @param {number[]} [taken] what else it must keep off, as `lines` (the benches placed so far: `benchLine`)
 * @returns {{x: number, y: number, fx: number, fy: number, L: number}|null} null: no hedge near, or no room at all
 */
export function benchByHedge(lines, x, y, fx, fy, lengths, taken = []) {
  const n = nearest(lines, x, y);
  if (!n || n[1] > REACH) return null;
  // nothing further than this can matter
  const far = Math.hypot(STEP + FEET, SIDE + lengths[0] / 2) + 1.3;
  lines = around(lines, x, y, far);
  taken = around(taken, x, y, far);
  // across the hedge, on the side where the bench stands (on the line itself: the side it faces)
  let nx = -n[5], ny = n[4];
  const side = n[1] > 0.1 ? n[2] * nx + n[3] * ny : fx * nx + fy * ny;
  if (side < 0) {
    nx = -nx;
    ny = -ny;
  }
  /** Whether a line of length L across (ax, ay), v metres before (px, py), is clear of everything. */
  const free = (px, py, ax, ay, v, L) => {
    for (let k = -2; k <= 2; k++) {
      const u = (k / 4) * L;
      const qx = px + ax * v - ay * u, qy = py + ay * v + ax * u;
      if (nearest(lines, qx, qy)[0] < 0) return false;
      const t = taken.length ? nearest(taken, qx, qy) : null;
      if (t && t[0] < 0) return false;
    }
    return true;
  };
  // squarely; in a corner also with the back to the other wall or, as mapped, across the corner
  const ways = [[nx, ny, 0], [-ny, nx, 0.6], [ny, -nx, 0.6], [fx, fy, 0.9]];
  for (const L of lengths) {
    let best = null, cost = Infinity;
    for (const [ax, ay, turn] of ways) {
      for (let j = 0; j <= 2 * (SIDE / 0.1); j++) {
        const u = (j & 1 ? 0.1 : -0.1) * Math.ceil(j / 2);
        for (let s = 0; s <= STEP + 1e-6; s += j ? 0.15 : 0.05) {
          const c = s + Math.abs(u) + turn;
          if (c >= cost) break;
          const px = x + ax * s - ay * u, py = y + ay * s + ax * u;
          if (!free(px, py, ax, ay, -BACK, L) || !free(px, py, ax, ay, FEET, L)) continue;
          if (crosses(lines, x + nx * 0.05, y + ny * 0.05, px, py)) continue;
          cost = c;
          best = { x: px, y: py, fx: ax, fy: ay, L };
          break;
        }
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * A small thing (a bin) beside a hedge, taken out of the leaves on the side where it stands.
 * @param {number[]} lines `hedgeLines` @param {number} x @param {number} y tile metres @param {number} r its radius, m
 * @returns {number[]} where it stands, tile metres
 */
export function clearOfHedge(lines, x, y, r) {
  for (let k = 0; k < 3; k++) {
    const n = nearest(lines, x, y);
    if (!n || n[0] >= r - 1e-6) break;
    const l = n[1] > 1e-3 ? n[1] : 1, ux = n[1] > 1e-3 ? n[2] / l : -n[5], uy = n[1] > 1e-3 ? n[3] / l : n[4];
    x += ux * (r - n[0]);
    y += uy * (r - n[0]);
  }
  return [x, y];
}

/**
 * A bin at a bench: the map puts it a hand from the end of a shorter bench than ours, so it is slid past the end.
 * @param {number[]} seats of `props/place.js`: x, height, z = -y, yaw (front +z), length, ...
 * @param {number} x @param {number} y tile metres @param {number} r its radius, m
 * @returns {number[]}
 */
export function clearOfBenches(seats, x, y, r) {
  for (let k = 0; k + 5 <= seats.length; k += 5) {
    const dx = x - seats[k], dz = -y - seats[k + 2], c = Math.cos(seats[k + 3]), s = Math.sin(seats[k + 3]);
    const u = dx * c - dz * s, v = dx * s + dz * c, end = seats[k + 4] / 2 + r;
    if (Math.abs(u) >= end || v < -0.4 - r || v > 0.3 + r) continue;
    const d = (u < 0 ? -end : end) - u;
    x += d * c;
    y += d * s;
  }
  return [x, y];
}
