/**
 * Wall segments of a footprint ring (DOM-free, pure): the planar pieces a facade is laid out on.
 *
 * A segment is a straight stretch of wall with one kind of flags. Coordinates are plan metres (x east, y north)
 * relative to the tile's south-west corner, as in the data; the outside of the building is on the right of the
 * direction of travel (outer rings run counter-clockwise, holes clockwise).
 */
import { PARTY, STREET, PASSAGE } from '../geom/roofs.js';

export const KIND_COURT = 0;
export const KIND_STREET = 1;
export const KIND_PARTY = 2;
export const KIND_PASSAGE = 3;

/** Kind of wall from the data flags. */
export function kindOf(flag) {
  if (flag & PASSAGE) return KIND_PASSAGE;
  if (flag & PARTY) return KIND_PARTY;
  if (flag & STREET) return KIND_STREET;
  return KIND_COURT;
}

/**
 * @typedef {Object} Segment
 * @property {number} ring index of the ring
 * @property {number} e0 first edge of the ring in the segment
 * @property {number} count edges merged into it
 * @property {number} ax @property {number} ay start, plan metres
 * @property {number} bx @property {number} by end
 * @property {number} tx @property {number} ty unit direction
 * @property {number} L length
 * @property {number} flag wall flags of the data (1 PARTY, 2 STREET, 4 PASSAGE)
 * @property {number} kind KIND_*
 * @property {number} turn0 signed turn at the start vertex, radians; positive = an outer (convex) corner of the building, negative = an inner corner
 * @property {number} turn1 signed turn at the end vertex
 * @property {number} prev index of the previous segment of the ring @property {number} next
 */

/**
 * Split the rings of a footprint into segments. Consecutive edges that continue straight (within `straightDeg`)
 * and carry the same flags merge into one.
 * @param {number[][]} rings cleaned rings in metres (see `footprint` in geom/buildings.js)
 * @param {number[][]} flags per-edge flags per ring
 * @param {number} [straightDeg]
 * @returns {Segment[]}
 */
export function ringSegments(rings, flags, straightDeg = 1.5) {
  const out = [];
  const cosS = Math.cos((straightDeg * Math.PI) / 180);
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const fl = flags[r];
    const n = ring.length >> 1;
    if (n < 3) continue;
    const dx = new Float64Array(n);
    const dy = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const ex = ring[2 * k1] - ring[2 * k];
      const ey = ring[2 * k1 + 1] - ring[2 * k + 1];
      const l = Math.hypot(ex, ey) || 1e-9;
      dx[k] = ex / l;
      dy[k] = ey / l;
    }
    // A vertex is a break when the wall turns there or the flags change.
    const brk = new Uint8Array(n);
    let first = -1;
    for (let k = 0; k < n; k++) {
      const p = (k + n - 1) % n;
      if (dx[p] * dx[k] + dy[p] * dy[k] < cosS || (fl[p] & 7) !== (fl[k] & 7)) {
        brk[k] = 1;
        if (first < 0) first = k;
      }
    }
    if (first < 0) first = 0; // cannot happen for a closed polygon; be safe
    const base = out.length;
    let k = first;
    let done = 0;
    while (done < n) {
      const e0 = k;
      let count = 0;
      do {
        count++;
        k = (k + 1) % n;
      } while (!brk[k] && count < n);
      const ax = ring[2 * e0];
      const ay = ring[2 * e0 + 1];
      const bx = ring[2 * k];
      const by = ring[2 * k + 1];
      const L = Math.hypot(bx - ax, by - ay);
      const flag = fl[e0] & 7;
      out.push({
        ring: r, e0, count, ax, ay, bx, by,
        tx: L > 1e-6 ? (bx - ax) / L : dx[e0], ty: L > 1e-6 ? (by - ay) / L : dy[e0],
        L, flag, kind: kindOf(flag), turn0: 0, turn1: 0, prev: -1, next: -1,
      });
      done += count;
    }
    const m = out.length - base;
    for (let i = 0; i < m; i++) {
      const s = out[base + i];
      const nx = out[base + ((i + 1) % m)];
      s.next = base + ((i + 1) % m);
      nx.prev = base + i;
      // The solid is on the left: a left turn (positive cross) is an outer corner of the building.
      const cross = s.tx * nx.ty - s.ty * nx.tx;
      const dot = s.tx * nx.tx + s.ty * nx.ty;
      const turn = Math.atan2(cross, dot);
      s.turn1 = turn;
      nx.turn0 = turn;
    }
  }
  return out;
}

/**
 * Project a plan point onto a segment.
 * @returns {{s: number, d: number}} metres along the segment and signed distance outwards
 */
export function projectOnSegment(seg, x, y) {
  const px = x - seg.ax;
  const py = y - seg.ay;
  return { s: px * seg.tx + py * seg.ty, d: px * seg.ty - py * seg.tx };
}
