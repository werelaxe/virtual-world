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

function fromTree(tree, minArea) {
  const out = [];
  const ex = ClipperLib.JS.PolyTreeToExPolygons(tree);
  for (let k = 0; k < ex.length; k++) {
    const outer = ex[k].outer;
    if (outer.length < 3 || Math.abs(ClipperLib.Clipper.Area(outer)) < minArea) continue;
    const rings = [flat(outer)];
    for (const h of ex[k].holes) {
      if (h.length >= 3 && Math.abs(ClipperLib.Clipper.Area(h)) >= minArea) rings.push(flat(h));
    }
    out.push(rings);
  }
  return out;
}

function run(type, subject, clip, minArea) {
  const c = new ClipperLib.Clipper();
  c.PreserveCollinear = true;
  addPolys(c, subject, PolyType.ptSubject);
  addPolys(c, clip, PolyType.ptClip);
  const tree = new ClipperLib.PolyTree();
  c.Execute(type, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
  return fromTree(tree, minArea);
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
    const tree = new ClipperLib.PolyTree();
    co.Execute(tree, d);
    for (const poly of fromTree(tree, 4)) parts.push(poly);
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
  const tree = new ClipperLib.PolyTree();
  co.Execute(tree, delta);
  return fromTree(tree, 4);
}
