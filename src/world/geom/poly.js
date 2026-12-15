/**
 * Small polygon helpers shared by the mesh builders (DOM-free, used inside workers and in unit tests).
 *
 * Conventions: a ring is a flat array `[x0, y0, x1, y1, ...]`, not closed. A polygon is an array of rings, the
 * outer one first (counter-clockwise in a y-up frame) and then the holes (clockwise), so the interior is on the
 * left of every directed edge.
 */
import earcut from 'earcut';

/** Signed area of a flat ring (positive = counter-clockwise, y up). */
export function signedArea(ring) {
  let a = 0;
  for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) a += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  return a / 2;
}

/** Area of a polygon: outer ring minus holes. */
export function polygonArea(rings) {
  let a = 0;
  for (let r = 0; r < rings.length; r++) a += signedArea(rings[r]);
  return a;
}

/** Even-odd test of a point against all rings of a polygon at once (holes are just more rings). */
export function pointInRings(x, y, rings) {
  let inside = false;
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
      const yi = ring[i + 1];
      const yj = ring[j + 1];
      if (yi > y !== yj > y && x < ((ring[j] - ring[i]) * (y - yi)) / (yj - yi) + ring[i]) inside = !inside;
    }
  }
  return inside;
}

/**
 * Remove consecutive duplicate vertices (closer than `eps`) from a ring, keeping a parallel per-edge array in
 * step: entry k of `perEdge` describes the edge from vertex k to k + 1, and survives with its start vertex.
 * @param {ArrayLike<number>} ring
 * @param {ArrayLike<number>|null} perEdge
 * @param {number} eps
 * @returns {{ring: number[], perEdge: number[]|null}|null} null when fewer than 3 vertices remain
 */
export function cleanRing(ring, perEdge, eps) {
  const n = ring.length >> 1;
  const out = [];
  const pe = perEdge ? [] : null;
  for (let k = 0; k < n; k++) {
    const x = ring[2 * k];
    const y = ring[2 * k + 1];
    const m = out.length;
    if (m >= 2 && Math.abs(out[m - 2] - x) < eps && Math.abs(out[m - 1] - y) < eps) {
      if (pe) pe[pe.length - 1] = perEdge[k]; // the surviving vertex now starts this edge
      continue;
    }
    out.push(x, y);
    if (pe) pe.push(perEdge[k]);
  }
  while (out.length >= 8 && Math.abs(out[0] - out[out.length - 2]) < eps && Math.abs(out[1] - out[out.length - 1]) < eps) {
    out.length -= 2;
    if (pe) pe.length -= 1;
  }
  if (out.length < 6) return null;
  return { ring: out, perEdge: pe };
}

/**
 * Triangulate a polygon with holes.
 * @param {ArrayLike<number>[]} rings
 * @returns {{verts: number[], tris: number[]}} `verts` is all rings concatenated (flat x, y); `tris` are
 *   vertex indices, counter-clockwise for a counter-clockwise outer ring
 */
export function triangulate(rings) {
  const verts = [];
  const holes = [];
  for (let r = 0; r < rings.length; r++) {
    if (r > 0) holes.push(verts.length >> 1);
    const ring = rings[r];
    for (let i = 0; i < ring.length; i++) verts.push(ring[i]);
  }
  const tris = earcut(verts, holes, 2);
  // earcut keeps the winding of the outer ring it is given? It does not promise to: make it counter-clockwise.
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i] * 2;
    const b = tris[i + 1] * 2;
    const c = tris[i + 2] * 2;
    const cross = (verts[b] - verts[a]) * (verts[c + 1] - verts[a + 1]) - (verts[b + 1] - verts[a + 1]) * (verts[c] - verts[a]);
    if (cross < 0) {
      const t = tris[i + 1];
      tris[i + 1] = tris[i + 2];
      tris[i + 2] = t;
    }
  }
  return { verts, tris };
}

/** Area-weighted centroid of a ring (vertex mean for a degenerate ring). */
export function centroid(ring) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const f = ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
    a += f;
    cx += (ring[j] + ring[i]) * f;
    cy += (ring[j + 1] + ring[i + 1]) * f;
  }
  if (Math.abs(a) < 1e-9) {
    cx = 0;
    cy = 0;
    for (let i = 0; i < n; i += 2) {
      cx += ring[i];
      cy += ring[i + 1];
    }
    return [cx / (n / 2), cy / (n / 2)];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

/**
 * Split a ring into "sides": maximal runs of edges that turn by less than `maxTurnDeg` at each joint.
 * A ring without any sharper corner (a circle) is one side that starts at vertex 0.
 * @param {ArrayLike<number>} ring
 * @param {number} maxTurnDeg
 * @returns {Array<{start: number, count: number, len: number, dx: number, dy: number}>} `start` is the index of
 *   the first edge, `count` the number of edges, `dx, dy` the unit direction from the side's first vertex to
 *   its last
 */
export function ringSides(ring, maxTurnDeg) {
  const n = ring.length >> 1;
  const cosMax = Math.cos((maxTurnDeg * Math.PI) / 180);
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);
  const len = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    const ex = ring[2 * k1] - ring[2 * k];
    const ey = ring[2 * k1 + 1] - ring[2 * k + 1];
    const l = Math.hypot(ex, ey) || 1e-12;
    dx[k] = ex / l;
    dy[k] = ey / l;
    len[k] = l;
  }
  // corner[k]: the joint at vertex k (between edge k - 1 and edge k) is a real corner
  let first = -1;
  const corner = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    const p = (k + n - 1) % n;
    if (dx[p] * dx[k] + dy[p] * dy[k] < cosMax) {
      corner[k] = 1;
      if (first < 0) first = k;
    }
  }
  const sides = [];
  if (first < 0) {
    let total = 0;
    for (let k = 0; k < n; k++) total += len[k];
    sides.push({ start: 0, count: n, len: total, dx: dx[0], dy: dy[0] });
    return sides;
  }
  let k = first;
  do {
    let count = 0;
    let total = 0;
    const start = k;
    do {
      total += len[k];
      count++;
      k = (k + 1) % n;
    } while (!corner[k]);
    const ex = ring[2 * k] - ring[2 * start];
    const ey = ring[2 * k + 1] - ring[2 * start + 1];
    const l = Math.hypot(ex, ey) || 1e-12;
    sides.push({ start, count, len: total, dx: ex / l, dy: ey / l });
  } while (k !== first);
  return sides;
}
