/**
 * Shore lines of a tile and the plain geometry on top of them (DOM-free, pure: worker and unit tests).
 *
 * A shore segment is a stretch of an edge of a land or roadway polygon with water on its outer side. Segments
 * are chained into runs: polylines in tile metres (x east, y north) with the **water on the right-hand side**
 * of the direction of travel. Everything that follows a bank (walls, parapets, railings, descents) is laid
 * out along runs.
 */
import { classify } from '../geom/grid.js';
import { latticeCrossings } from '../geom/clip.js';

function onBorder(ax, ay, bx, by, S) {
  return (ax <= 1 && bx <= 1) || (ax >= S - 1 && bx >= S - 1) || (ay <= 1 && by <= 1) || (ay >= S - 1 && by >= S - 1);
}

/**
 * Edges of polygons that have water outside.
 * @param {ArrayLike<number>[][]} polys polygons (rings of tile centimetres, outer rings counter-clockwise)
 * @param {number[]} tops height of the top of each polygon (metres): the wall under the edge ends there
 * @param {number} S tile size in centimetres
 * @param {import('../geom/grid.js').PolyGrid} grid point location over roads and water (as terrain.js builds it)
 * @param {ArrayLike<number>} polyKind per grid polygon: 2 = water
 * @returns {{ax: number, ay: number, bx: number, by: number, w: number, top: number}[]} metres; `w` is the grid
 *   polygon index of the water outside
 */
export function shoreSegments(polys, tops, S, grid, polyKind) {
  const out = [];
  for (let pi = 0; pi < polys.length; pi++) {
    const top = tops[pi];
    for (const ring of polys[pi]) {
      const n = ring.length;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const ax = ring[j];
        const ay = ring[j + 1];
        const bx = ring[i];
        const by = ring[i + 1];
        if (onBorder(ax, ay, bx, by, S)) continue;
        const dx = bx - ax;
        const dy = by - ay;
        const L = Math.hypot(dx, dy);
        if (L < 0.5) continue;
        const ox = (dy / L) * 4; // 4 cm to the right: outside
        const oy = (-dx / L) * 4;
        const m = Math.max(1, Math.ceil(L / 300));
        let spanStart = 0;
        let spanW = -1;
        for (let s = 0; s <= m; s++) {
          let w = -1;
          if (s < m) {
            const t = (s + 0.5) / m;
            const px = ax + dx * t + ox;
            const py = ay + dy * t + oy;
            if (px >= 0 && py >= 0 && px <= S && py <= S) {
              const p = classify(grid, px, py);
              if (p >= 0 && polyKind[p] === 2) w = p;
            }
          }
          if (w !== spanW) {
            if (spanW >= 0) {
              const t0 = spanStart / m;
              const t1 = s / m;
              out.push({
                ax: (ax + dx * t0) / 100,
                ay: (ay + dy * t0) / 100,
                bx: (ax + dx * t1) / 100,
                by: (ay + dy * t1) / 100,
                w: spanW,
                top,
              });
            }
            spanStart = s;
            spanW = w;
          }
        }
      }
    }
  }
  return out;
}

/**
 * @typedef {Object} Run
 * @property {number[]} pts flat x, y of the vertices, metres
 * @property {number[]} w per segment: water polygon index
 * @property {number[]} top per segment: height of the wall top
 * @property {boolean} closed the last vertex repeats the first
 */

const keyOf = (x, y) => Math.round(x * 100) + ':' + Math.round(y * 100);

/**
 * Chain segments end to start into runs.
 * @param {{ax: number, ay: number, bx: number, by: number, w: number, top: number}[]} segs
 * @returns {Run[]}
 */
export function chainRuns(segs) {
  const byStart = new Map();
  const ends = new Set();
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k];
    const key = keyOf(s.ax, s.ay);
    if (!byStart.has(key)) byStart.set(key, []);
    byStart.get(key).push(k);
    ends.add(keyOf(s.bx, s.by));
  }
  const used = new Uint8Array(segs.length);
  const runs = [];
  const follow = (first) => {
    const run = { pts: [segs[first].ax, segs[first].ay], w: [], top: [], closed: false };
    let k = first;
    const startKey = keyOf(segs[first].ax, segs[first].ay);
    while (k >= 0) {
      used[k] = 1;
      const s = segs[k];
      run.pts.push(s.bx, s.by);
      run.w.push(s.w);
      run.top.push(s.top);
      const key = keyOf(s.bx, s.by);
      if (key === startKey) {
        run.closed = true;
        break;
      }
      const next = byStart.get(key);
      k = -1;
      if (next) {
        for (const c of next) {
          if (!used[c]) {
            k = c;
            break;
          }
        }
      }
    }
    runs.push(run);
  };
  // open runs first: start where no segment ends
  for (let k = 0; k < segs.length; k++) {
    if (!used[k] && !ends.has(keyOf(segs[k].ax, segs[k].ay))) follow(k);
  }
  for (let k = 0; k < segs.length; k++) if (!used[k]) follow(k);
  return runs;
}

/** Length of a flat polyline. */
export function lineLength(pts) {
  let L = 0;
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return L;
}

/**
 * Drop vertices that lie within `tol` of the line through their kept neighbours (Douglas-Peucker).
 * @param {number[]} pts flat x, y @param {number} tol metres
 * @param {number} [step] on hills: posts of the relief lattice are this far apart (metres); the line gets a vertex wherever it
 *   crosses the lattice, so that a foot or a top laid out over its vertices may follow the ground and the river
 * @returns {{pts: number[], index: number[]}} `index[k]` is the original vertex of kept vertex `k` (of a crossing: that of
 *   the kept vertex before it)
 */
export function simplifyLine(pts, tol, step = 0) {
  if (step > 0) return withCrossings(simplifyLine(pts, tol), step);
  const n = pts.length >> 1;
  if (n <= 2) return { pts: Array.from(pts), index: n === 2 ? [0, 1] : [0] };
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [0, n - 1];
  while (stack.length) {
    const b = stack.pop();
    const a = stack.pop();
    const ax = pts[2 * a];
    const ay = pts[2 * a + 1];
    const dx = pts[2 * b] - ax;
    const dy = pts[2 * b + 1] - ay;
    const l2 = dx * dx + dy * dy;
    let worst = -1;
    let wd = tol;
    for (let k = a + 1; k < b; k++) {
      const px = pts[2 * k] - ax;
      const py = pts[2 * k + 1] - ay;
      let d;
      if (l2 < 1e-12) d = Math.hypot(px, py);
      else {
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2));
        d = Math.hypot(px - dx * t, py - dy * t);
      }
      if (d > wd) {
        wd = d;
        worst = k;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push(a, worst, worst, b);
    }
  }
  const out = [];
  const index = [];
  for (let k = 0; k < n; k++) {
    if (keep[k]) {
      out.push(pts[2 * k], pts[2 * k + 1]);
      index.push(k);
    }
  }
  return { pts: out, index };
}

/** A line with a vertex at every crossing of the lattice. */
function withCrossings(line, step) {
  const { pts, index } = line;
  const out = [pts[0], pts[1]];
  const from = [index[0]];
  for (let k = 1; k < index.length; k++) {
    latticeCrossings(pts[2 * k - 2], pts[2 * k - 1], pts[2 * k], pts[2 * k + 1], step, out);
    while (from.length < out.length >> 1) from.push(index[k - 1]);
    out.push(pts[2 * k], pts[2 * k + 1]);
    from.push(index[k]);
  }
  return { pts: out, index: from };
}

/**
 * Offset a polyline to its right-hand side by `d` (negative: to the left) with mitred corners.
 * @param {ArrayLike<number>} pts flat x, y
 * @param {number} d metres
 * @param {boolean} [closed] the last vertex repeats the first
 * @param {number} [limit] longest mitre as a multiple of `d` (default 2.5)
 * @returns {number[]} same number of vertices
 */
export function offsetLine(pts, d, closed = false, limit = 2.5) {
  const n = pts.length >> 1;
  const out = new Array(n * 2);
  for (let k = 0; k < n; k++) {
    let p = k - 1;
    let q = k + 1;
    if (closed) {
      if (p < 0) p = n - 2;
      if (q > n - 1) q = 1;
    }
    let ux = 0;
    let uy = 0;
    let vx = 0;
    let vy = 0;
    if (p >= 0) {
      ux = pts[2 * k] - pts[2 * p];
      uy = pts[2 * k + 1] - pts[2 * p + 1];
      const l = Math.hypot(ux, uy) || 1;
      ux /= l;
      uy /= l;
    }
    if (q <= n - 1) {
      vx = pts[2 * q] - pts[2 * k];
      vy = pts[2 * q + 1] - pts[2 * k + 1];
      const l = Math.hypot(vx, vy) || 1;
      vx /= l;
      vy /= l;
    }
    if (p < 0) {
      ux = vx;
      uy = vy;
    }
    if (q > n - 1) {
      vx = ux;
      vy = uy;
    }
    // right-hand normals of both directions, averaged
    let nx = uy + vy;
    let ny = -ux - vx;
    const l = Math.hypot(nx, ny);
    if (l < 1e-6) {
      nx = uy;
      ny = -ux;
    } else {
      nx /= l;
      ny /= l;
    }
    const cos = nx * uy + ny * -ux; // cosine of half the turn
    const m = Math.min(limit, 1 / Math.max(cos, 0.05));
    out[2 * k] = pts[2 * k] + nx * d * m;
    out[2 * k + 1] = pts[2 * k + 1] + ny * d * m;
  }
  return out;
}

/**
 * Split a polyline into stretches at corners sharper than `maxTurn`.
 * @param {ArrayLike<number>} pts flat x, y
 * @param {number} maxTurn radians
 * @returns {number[][]} vertex index ranges `[first, last]` (inclusive)
 */
export function splitAtCorners(pts, maxTurn) {
  const n = pts.length >> 1;
  const out = [];
  if (n < 2) return out;
  let first = 0;
  for (let k = 1; k < n - 1; k++) {
    const ux = pts[2 * k] - pts[2 * k - 2];
    const uy = pts[2 * k + 1] - pts[2 * k - 1];
    const vx = pts[2 * k + 2] - pts[2 * k];
    const vy = pts[2 * k + 3] - pts[2 * k + 1];
    const turn = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
    if (turn > maxTurn) {
      out.push([first, k]);
      first = k;
    }
  }
  out.push([first, n - 1]);
  return out;
}

/**
 * Points at equal distances along a polyline.
 * @param {ArrayLike<number>} pts flat x, y
 * @param {number} first index of the first vertex @param {number} last index of the last vertex
 * @param {number} count number of intervals (>= 1)
 * @returns {number[]} `count + 1` points, flat x, y
 */
export function divideLine(pts, first, last, count) {
  let L = 0;
  for (let k = first; k < last; k++) L += Math.hypot(pts[2 * k + 2] - pts[2 * k], pts[2 * k + 3] - pts[2 * k + 1]);
  const out = [pts[2 * first], pts[2 * first + 1]];
  let seg = first;
  let acc = 0;
  let segLen = Math.hypot(pts[2 * seg + 2] - pts[2 * seg], pts[2 * seg + 3] - pts[2 * seg + 1]);
  for (let i = 1; i < count; i++) {
    const target = (L * i) / count;
    while (seg < last - 1 && acc + segLen < target) {
      acc += segLen;
      seg++;
      segLen = Math.hypot(pts[2 * seg + 2] - pts[2 * seg], pts[2 * seg + 3] - pts[2 * seg + 1]);
    }
    const t = segLen > 1e-9 ? Math.min(1, (target - acc) / segLen) : 0;
    out.push(pts[2 * seg] + (pts[2 * seg + 2] - pts[2 * seg]) * t, pts[2 * seg + 1] + (pts[2 * seg + 3] - pts[2 * seg + 1]) * t);
  }
  out.push(pts[2 * last], pts[2 * last + 1]);
  return out;
}

/**
 * Number of equal bays for a stretch: `round(length / pitch)`, at least one (street.md 7.3: the spacing
 * stretches, the count of parts in a bay never changes).
 */
export function bayCount(length, pitch) {
  return Math.max(1, Math.round(length / pitch));
}

/**
 * Point and direction at a distance along a polyline.
 * @param {ArrayLike<number>} pts flat x, y @param {number} s metres from the first vertex (clamped)
 * @param {{x: number, y: number, dx: number, dy: number, seg: number}} out
 */
export function pointAt(pts, s, out) {
  const n = pts.length >> 1;
  let acc = 0;
  for (let k = 0; k < n - 1; k++) {
    const dx = pts[2 * k + 2] - pts[2 * k];
    const dy = pts[2 * k + 3] - pts[2 * k + 1];
    const l = Math.hypot(dx, dy);
    if (s <= acc + l || k === n - 2) {
      const t = l > 1e-9 ? Math.max(0, Math.min(1, (s - acc) / l)) : 0;
      out.x = pts[2 * k] + dx * t;
      out.y = pts[2 * k + 1] + dy * t;
      out.dx = l > 1e-9 ? dx / l : 1;
      out.dy = l > 1e-9 ? dy / l : 0;
      out.seg = k;
      return out;
    }
    acc += l;
  }
  out.x = pts[0];
  out.y = pts[1];
  out.dx = 1;
  out.dy = 0;
  out.seg = 0;
  return out;
}

/** Even-odd point in polygon (rings of flat coordinates). */
export function inPolygon(rings, x, y) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
      const yi = ring[i + 1];
      const yj = ring[j + 1];
      if (yi > y !== yj > y && x < ((ring[j] - ring[i]) * (y - yi)) / (yj - yi) + ring[i]) inside = !inside;
    }
  }
  return inside;
}
