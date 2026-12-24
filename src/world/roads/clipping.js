/**
 * Polygon set operations on the integer coordinates of a tile (DOM-free, clipper-lib underneath).
 *
 * A polygon is an array of flat rings `[x0, y0, x1, y1, ...]`, the outer ring first (counter-clockwise, y up)
 * and then its holes (clockwise), as in docs/data-format.md. Coordinates must be integers (tile centimetres).
 * Results keep every vertex that lies on an input edge (`PreserveCollinear`), so the pieces of a partition
 * share their boundary vertices and the triangulated pieces meet without T-junction cracks.
 */
import ClipperLib from 'clipper-lib';

const { ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib;

function addPolys(clipper, polys, type) {
  for (let p = 0; p < polys.length; p++) {
    const rings = polys[p];
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      const n = ring.length >> 1;
      if (n < 3) continue;
      const path = new Array(n);
      for (let k = 0; k < n; k++) path[k] = { X: Math.round(ring[2 * k]), Y: Math.round(ring[2 * k + 1]) };
      clipper.AddPath(path, type, true);
    }
  }
}

function flat(path) {
  const out = new Array(path.length * 2);
  for (let k = 0; k < path.length; k++) {
    out[2 * k] = path[k].X;
    out[2 * k + 1] = path[k].Y;
  }
  return out;
}

/** Twice the signed area of a flat ring (positive = counter-clockwise). */
function area2(r) {
  let a = 0;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
  return a;
}

/** Cut a ring that comes back to one of its own points into loops without such points. */
function loopsOf(path, out) {
  const at = new Map();
  const stack = [];
  for (const q of path) {
    const key = q.X * 1048576 + q.Y;
    const from = at.get(key);
    if (from !== undefined) {
      const loop = stack.splice(from);
      if (loop.length >= 3) out.push(flat(loop));
      for (const o of loop) at.delete(o.X * 1048576 + o.Y);
    }
    at.set(key, stack.length);
    stack.push(q);
  }
  if (stack.length >= 3) out.push(flat(stack));
}

function inRing(x, y, r) {
  let c = false;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  }
  return c;
}

/** A point inside a ring: the middle of its widest stretch on a line through its middle. */
function pointIn(r) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 1; k < r.length; k += 2) {
    if (r[k] < lo) lo = r[k];
    if (r[k] > hi) hi = r[k];
  }
  const y = Math.floor((lo + hi) / 2) + 0.5;
  const xs = [];
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    if (r[i + 1] > y !== r[j + 1] > y) xs.push(((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]);
  }
  xs.sort((p, q) => p - q);
  let x = r[0];
  let w = -1;
  for (let k = 0; k + 1 < xs.length; k += 2) {
    if (xs[k + 1] - xs[k] <= w) continue;
    w = xs[k + 1] - xs[k];
    x = (xs[k] + xs[k + 1]) / 2;
  }
  return [x, y];
}

/**
 * The rings of a result as polygons. Where pieces touch in a point clipper returns one ring that passes the point
 * twice, or hands out a hole as an outer ring: triangulated like that, the piece covered its neighbours (asphalt over
 * the slabs beside a street). So the rings are cut at such points and sorted by the way they turn: the filled side is
 * on the left of every ring, holes turn clockwise and belong to the smallest outer ring round them.
 */
function fromPaths(paths, minArea) {
  const loops = [];
  for (const path of paths) loopsOf(path, loops);
  const outers = [];
  const holes = [];
  for (const r of loops) {
    const a = area2(r) / 2;
    if (a >= minArea) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let k = 0; k < r.length; k += 2) {
        if (r[k] < minX) minX = r[k];
        if (r[k] > maxX) maxX = r[k];
        if (r[k + 1] < minY) minY = r[k + 1];
        if (r[k + 1] > maxY) maxY = r[k + 1];
      }
      outers.push({ rings: [r], a, minX, minY, maxX, maxY });
    } else if (-a >= minArea) holes.push(r);
  }
  if (holes.length) {
    const bySize = outers.slice().sort((p, q) => p.a - q.a);
    for (const h of holes) {
      // (its own area is inside that ring too, whatever lies on its edges)
      const [x, y] = pointIn(h);
      const a = -area2(h) / 2;
      const o = bySize.find((q) => q.a > a && x > q.minX && x < q.maxX && y > q.minY && y < q.maxY && inRing(x, y, q.rings[0]));
      if (o) o.rings.push(h);
    }
  }
  return outers.map((o) => o.rings);
}

function run(type, subject, clip, minArea) {
  const c = new ClipperLib.Clipper();
  c.PreserveCollinear = true;
  addPolys(c, subject, PolyType.ptSubject);
  addPolys(c, clip, PolyType.ptClip);
  const paths = new ClipperLib.Paths();
  c.Execute(type, paths, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
  return fromPaths(paths, minArea);
}

/**
 * `subject` minus `clip`.
 * @param {ArrayLike<number>[][]} subject polygons
 * @param {ArrayLike<number>[][]} clip polygons
 * @param {number} [minArea] pieces and holes smaller than this are dropped (square units, default 4)
 * @returns {number[][][]} polygons
 */
export function difference(subject, clip, minArea = 4) {
  if (subject.length === 0) return [];
  return run(ClipType.ctDifference, subject, clip, minArea);
}

/** The part of `subject` inside `clip`. Arguments as for `difference`. */
export function intersection(subject, clip, minArea = 4) {
  if (subject.length === 0 || clip.length === 0) return [];
  return run(ClipType.ctIntersection, subject, clip, minArea);
}

/** The union of polygons that may overlap. */
export function union(polys, minArea = 4) {
  if (polys.length === 0) return [];
  return run(ClipType.ctUnion, polys, [], minArea);
}

/**
 * Open lines grown into polygons: everything within `delta` of a line (round joins and ends).
 * @param {ArrayLike<number>[]} lines flat polylines, integer coordinates
 * @param {number|number[]} delta distance, one for all or one per line
 * @returns {number[][][]} polygons (their union)
 */
export function bufferLines(lines, delta) {
  const parts = [];
  for (let l = 0; l < lines.length; l++) {
    const pl = lines[l];
    const n = pl.length >> 1;
    if (n < 2) continue;
    const d = Array.isArray(delta) ? delta[l] : delta;
    const path = new Array(n);
    for (let k = 0; k < n; k++) path[k] = { X: Math.round(pl[2 * k]), Y: Math.round(pl[2 * k + 1]) };
    // Arc tolerance of a few centimetres: the outline of a pavement zone needs no finer circle.
    const co = new ClipperLib.ClipperOffset(2, 8);
    co.AddPath(path, JoinType.jtRound, EndType.etOpenRound);
    const paths = new ClipperLib.Paths();
    co.Execute(paths, d);
    for (const poly of fromPaths(paths, 4)) parts.push(poly);
  }
  return parts.length > 1 ? union(parts) : parts;
}

/**
 * Polygons grown (positive `delta`) or shrunk (negative) with mitred corners.
 * @param {ArrayLike<number>[][]} polys
 * @param {number} delta
 * @returns {number[][][]}
 */
export function bufferPolygons(polys, delta) {
  if (polys.length === 0) return [];
  const co = new ClipperLib.ClipperOffset(2, 8);
  for (const rings of polys) {
    for (const ring of rings) {
      const n = ring.length >> 1;
      if (n < 3) continue;
      const path = new Array(n);
      for (let k = 0; k < n; k++) path[k] = { X: Math.round(ring[2 * k]), Y: Math.round(ring[2 * k + 1]) };
      co.AddPath(path, JoinType.jtMiter, EndType.etClosedPolygon);
    }
  }
  const paths = new ClipperLib.Paths();
  co.Execute(paths, delta);
  return fromPaths(paths, 4);
}
