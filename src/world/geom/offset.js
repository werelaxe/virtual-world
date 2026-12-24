/** Plan polylines moved sideways (DOM-free: workers, tests). */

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
