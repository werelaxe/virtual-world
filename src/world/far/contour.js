/**
 * Iso-lines of a raster (marching squares) joined into polylines, and their simplification. Pure: runs in the
 * far worker and in the unit tests.
 *
 * The far ground and the land beyond the data are cut where a picture says water, and the water plane is cut
 * where it says land; both cuts are made per pixel from the same bilinearly filtered texture at the threshold
 * 0.5. Seen at a grazing angle a ray can slip between the two (through the cut edge of the land at its height,
 * then onto the water plane metres lower where the picture already says land) and show the sky through a
 * crack along the far bank. The far system closes those cracks with "skirts": vertical walls standing on these
 * iso-lines, which are exactly where the filtered texture crosses the threshold (linear interpolation along
 * the texel grid is what bilinear filtering does on the grid lines).
 */

/**
 * Iso-lines of `values` at `threshold`. Grid points are the texel centres: point (x, y) is texel x of row y.
 * Saddles are decided by the mean of the four corners, as a bilinear surface would.
 * @param {ArrayLike<number>} values row-major, `w * h`
 * @param {number} w
 * @param {number} h
 * @param {number} threshold inside is `value >= threshold`
 * @returns {{pts: Float64Array, closed: boolean}[]} polylines in texel coordinates `[x0, y0, x1, y1, ...]`
 *   (a closed one does not repeat its first point)
 */
export function isoLines(values, w, h, threshold) {
  // one segment per crossing pair; an edge is identified by 2 * (y * w + x) + (0 horizontal, 1 vertical)
  const segA = [];
  const segB = [];
  const edgeKey = (x, y, vertical) => 2 * (y * w + x) + vertical;
  const add = (a, b) => {
    segA.push(a);
    segB.push(b);
  };
  for (let y = 0; y < h - 1; y++) {
    const r0 = y * w;
    const r1 = r0 + w;
    for (let x = 0; x < w - 1; x++) {
      const tl = values[r0 + x] >= threshold ? 1 : 0;
      const tr = values[r0 + x + 1] >= threshold ? 2 : 0;
      const br = values[r1 + x + 1] >= threshold ? 4 : 0;
      const bl = values[r1 + x] >= threshold ? 8 : 0;
      const c = tl | tr | br | bl;
      if (c === 0 || c === 15) continue;
      const top = edgeKey(x, y, 0);
      const right = edgeKey(x + 1, y, 1);
      const bottom = edgeKey(x, y + 1, 0);
      const left = edgeKey(x, y, 1);
      switch (c) {
        case 1: case 14: add(left, top); break;
        case 2: case 13: add(top, right); break;
        case 3: case 12: add(left, right); break;
        case 4: case 11: add(right, bottom); break;
        case 6: case 9: add(top, bottom); break;
        case 7: case 8: add(left, bottom); break;
        case 5: case 10: {
          const mean = (values[r0 + x] + values[r0 + x + 1] + values[r1 + x + 1] + values[r1 + x]) / 4;
          const centreIn = mean >= threshold;
          // 5: tl and br inside; 10: tr and bl inside
          if ((c === 5) === centreIn) {
            add(top, right);
            add(bottom, left);
          } else {
            add(left, top);
            add(right, bottom);
          }
          break;
        }
        default:
          break;
      }
    }
  }
  const nSeg = segA.length;
  // edge -> the (at most two) segments through it
  const first = new Map();
  const second = new Map();
  for (let s = 0; s < nSeg; s++) {
    for (const e of [segA[s], segB[s]]) {
      if (first.has(e)) second.set(e, s);
      else first.set(e, s);
    }
  }
  const other = (e, s) => {
    const a = first.get(e);
    if (a !== undefined && a !== s) return a;
    const b = second.get(e);
    if (b !== undefined && b !== s) return b;
    return -1;
  };
  const point = (e, out) => {
    const vertical = e & 1;
    const k = e >> 1;
    const x = k % w;
    const y = (k - x) / w;
    const v0 = values[k];
    const v1 = vertical ? values[k + w] : values[k + 1];
    const t = v1 === v0 ? 0.5 : Math.min(1, Math.max(0, (threshold - v0) / (v1 - v0)));
    if (vertical) out.push(x, y + t);
    else out.push(x + t, y);
  };
  const used = new Uint8Array(nSeg);
  const lines = [];
  for (let s0 = 0; s0 < nSeg; s0++) {
    if (used[s0]) continue;
    used[s0] = 1;
    // walk forward from segB, then backward from segA
    const fwd = [segA[s0], segB[s0]];
    let cur = segB[s0];
    let prev = s0;
    let closed = false;
    for (;;) {
      const nx = other(cur, prev);
      if (nx < 0 || used[nx]) {
        if (nx >= 0 && nx === s0) closed = true;
        break;
      }
      used[nx] = 1;
      cur = segA[nx] === cur ? segB[nx] : segA[nx];
      prev = nx;
      if (cur === fwd[0]) {
        closed = true;
        break;
      }
      fwd.push(cur);
    }
    let edges = fwd;
    if (!closed) {
      const back = [];
      cur = segA[s0];
      prev = s0;
      for (;;) {
        const nx = other(cur, prev);
        if (nx < 0 || used[nx]) break;
        used[nx] = 1;
        cur = segA[nx] === cur ? segB[nx] : segA[nx];
        prev = nx;
        back.push(cur);
      }
      if (back.length) edges = back.reverse().concat(fwd);
    }
    const pts = [];
    for (const e of edges) point(e, pts);
    lines.push({ pts: Float64Array.from(pts), closed });
  }
  return lines;
}

/**
 * Douglas-Peucker simplification of an open polyline (end points kept).
 * @param {ArrayLike<number>} pts `[x0, y0, ...]`
 * @param {number} tol
 * @returns {number[]}
 */
export function simplifyLine(pts, tol) {
  const n = pts.length >> 1;
  if (n <= 2 || !(tol > 0)) return Array.from(pts);
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const tol2 = tol * tol;
  const stack = [0, n - 1];
  while (stack.length) {
    const b = stack.pop();
    const a = stack.pop();
    if (b - a < 2) continue;
    const ax = pts[2 * a];
    const ay = pts[2 * a + 1];
    const dx = pts[2 * b] - ax;
    const dy = pts[2 * b + 1] - ay;
    const L2 = dx * dx + dy * dy;
    let idx = -1;
    let best = tol2;
    for (let k = a + 1; k < b; k++) {
      const px = pts[2 * k] - ax;
      const py = pts[2 * k + 1] - ay;
      let d2;
      if (L2 < 1e-12) d2 = px * px + py * py;
      else {
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2));
        const qx = px - t * dx;
        const qy = py - t * dy;
        d2 = qx * qx + qy * qy;
      }
      if (d2 > best) {
        best = d2;
        idx = k;
      }
    }
    if (idx >= 0) {
      keep[idx] = 1;
      stack.push(a, idx, idx, b);
    }
  }
  const out = [];
  for (let k = 0; k < n; k++) if (keep[k]) out.push(pts[2 * k], pts[2 * k + 1]);
  return out;
}

/**
 * Simplify a polyline of `isoLines`: closed ones as rings (split at the point farthest from the first),
 * open ones as lines.
 * @param {{pts: ArrayLike<number>, closed: boolean}} line
 * @param {number} tol
 * @returns {{pts: number[], closed: boolean}}
 */
export function simplifyIso(line, tol) {
  const p = line.pts;
  const n = p.length >> 1;
  if (!line.closed || n < 4) return { pts: simplifyLine(p, tol), closed: line.closed && n >= 3 };
  let far = 0;
  let best = -1;
  for (let k = 1; k < n; k++) {
    const d = (p[2 * k] - p[0]) ** 2 + (p[2 * k + 1] - p[1]) ** 2;
    if (d > best) {
      best = d;
      far = k;
    }
  }
  const a = simplifyLine(Array.prototype.slice.call(p, 0, 2 * far + 2), tol);
  const bSrc = Array.prototype.slice.call(p, 2 * far).concat([p[0], p[1]]);
  const b = simplifyLine(bSrc, tol);
  // a ends with `far`, b starts with `far` and ends with the first point
  const pts = a.concat(b.slice(2, b.length - 2));
  return { pts, closed: pts.length >= 6 };
}
