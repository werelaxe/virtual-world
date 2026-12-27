/**
 * Splitting triangles along iso-lines of one of their vertex attributes.
 *
 * Roofs with a curved or broken section (mansard, barrel, dome fallback) and arched bridge decks are built
 * flat first, with a per-vertex parameter (skeleton time, distance along the bridge axis); the triangles are
 * then cut at chosen values of that parameter so that the real height function can be applied to vertices that
 * are close enough together. Cuts on an edge shared by two triangles land on bit-identical points, so the mesh
 * stays watertight.
 *
 * Every triangle is cut on its own into the bands between the levels, and each band is one convex polygon made into a
 * fan: the triangles go with the number of bands crossed. (Cutting the triangles of one level again at the next doubles
 * their slivers: a deck of 600 m under a grid of 2.4 m came to 447 000 triangles, now some 10 000.)
 *
 * Below: polygons with holes cut along the lattice of the relief (`cutPolygon`).
 */
import { triangulate } from './poly.js';

/**
 * @param {number[]} verts triangle soup: `stride` numbers per vertex, three vertices per triangle
 * @param {number} stride
 * @param {number} ci index of the component to cut along
 * @param {ArrayLike<number>} levels ascending cut values
 * @returns {number[]} new triangle soup (same layout, same winding); the input when nothing was cut
 */
export function clipTrianglesByLevels(verts, stride, ci, levels) {
  if (!levels || levels.length === 0) return verts;
  const S = stride;
  const tri = S * 3;
  const n = levels.length;
  const eps = 1e-9;
  let out = null;
  // What is left above the last cut (a convex polygon), and the piece below it: S numbers a corner.
  let rest = [];
  let above = [];
  const below = [];
  for (let i = 0; i < verts.length; i += tri) {
    let li = firstCut(verts, i, S, ci, levels, eps);
    if (li === n) {
      if (out) for (let k = 0; k < tri; k++) out.push(verts[i + k]);
      continue;
    }
    if (!out) out = verts.slice(0, i);
    const hi = Math.max(verts[i + ci], verts[i + S + ci], verts[i + 2 * S + ci]);
    rest.length = 0;
    for (let k = 0; k < tri; k++) rest.push(verts[i + k]);
    for (; li < n && hi > levels[li] + eps; li++) {
      const L = levels[li];
      below.length = 0;
      above.length = 0;
      for (let ia = 0; ia < rest.length; ia += S) {
        const ib = ia + S < rest.length ? ia + S : 0;
        const va = rest[ia + ci];
        const vb = rest[ib + ci];
        const sa = va < L - eps ? -1 : va > L + eps ? 1 : 0;
        const sb = vb < L - eps ? -1 : vb > L + eps ? 1 : 0;
        if (sa <= 0) for (let c = 0; c < S; c++) below.push(rest[ia + c]);
        if (sa >= 0) for (let c = 0; c < S; c++) above.push(rest[ia + c]);
        if (sa * sb < 0) {
          // Interpolate from the lower end, so that both triangles sharing this edge compute the same point.
          const p = va < vb ? ia : ib;
          const q = va < vb ? ib : ia;
          const f = (L - rest[p + ci]) / (rest[q + ci] - rest[p + ci]);
          for (let c = 0; c < S; c++) {
            const v = c === ci ? L : rest[p + c] + (rest[q + c] - rest[p + c]) * f;
            below.push(v);
            above.push(v);
          }
        }
      }
      // a level within eps of the one before cuts nothing off
      if (below.length < tri || above.length < tri) continue;
      fan(out, below, S);
      const t = rest;
      rest = above;
      above = t;
    }
    fan(out, rest, S);
  }
  return out || verts;
}

/** A convex polygon (S numbers a corner) as triangles around its first corner. */
function fan(out, poly, S) {
  for (let k = S; k + S < poly.length; k += S) {
    for (let c = 0; c < S; c++) out.push(poly[c]);
    for (let c = 0; c < 2 * S; c++) out.push(poly[k + c]);
  }
}

/** Index of the first level that runs through the triangle at `i`, or the number of levels when none does. */
function firstCut(v, i, S, ci, levels, eps) {
  const v0 = v[i + ci];
  const v1 = v[i + S + ci];
  const v2 = v[i + 2 * S + ci];
  const lo = Math.min(v0, v1, v2);
  const hi = Math.max(v0, v1, v2);
  let a = 0;
  let b = levels.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (lo >= levels[m] - eps) a = m + 1;
    else b = m;
  }
  return a < levels.length && hi > levels[a] + eps ? a : levels.length;
}

/* ------------------------------------------------------------------------------- polygons on the relief lattice

   A city with hills (docs/design/relief.md) has posts every `step` and straight ground between them: in a cell the
   diagonal runs from the south-west to the north-east corner. A flat polygon must not cross a line of that lattice, or
   it cuts through the hill. Cut before it is triangulated it stays far cheaper than its finished triangles cut one by
   one (`cut` of src/world/relief/field.js): what lies in one lattice triangle is one piece, whatever its outline.

   Frame: x east, y north, posts at multiples of `step` (tile centimetres with step 2500, or metres with 25). */

/** A point this near a line of the lattice lies on it (share of the step: a tenth of a micron). */
const ON_LATTICE = 4e-9;

/**
 * Where a segment crosses the lattice, strictly between its ends and in order from a to b. The same points come out,
 * bit for bit, for b to a: two polygons with a common edge get common vertices.
 * @param {number} ax @param {number} ay @param {number} bx @param {number} by @param {number} step
 * @param {number[]} [out] flat x, y are appended
 * @returns {number[]} out
 */
export function latticeCrossings(ax, ay, bx, by, step, out = []) {
  const eps = step * ON_LATTICE;
  const swap = ax > bx || (ax === bx && ay > by);
  const px = swap ? bx : ax;
  const py = swap ? by : ay;
  const qx = swap ? ax : bx;
  const qy = swap ? ay : by;
  const found = [];
  for (let f = 0; f < 3; f++) {
    // lines x = k step, y = k step, x - y = k step
    const p = f === 0 ? px : f === 1 ? py : px - py;
    const q = f === 0 ? qx : f === 1 ? qy : qx - qy;
    const hi = Math.max(p, q) - eps;
    for (let k = Math.floor((Math.min(p, q) + eps) / step) + 1; k * step < hi; k++) {
      const t = (k * step - p) / (q - p);
      let x = f === 0 ? k * step : px + (qx - px) * t;
      let y = f === 1 ? k * step : py + (qy - py) * t;
      // a line met at a post meets all three there
      const u = Math.round((f === 0 ? y : x) / step) * step;
      if (Math.abs(u - (f === 0 ? y : x)) <= eps) {
        if (f === 0) y = u;
        else x = u;
      }
      if (f === 2) y = x - k * step;
      found.push([t, x, y]);
    }
  }
  if (found.length > 1) found.sort((a, b) => a[0] - b[0]);
  let lx = NaN;
  let ly = NaN;
  for (let k = 0; k < found.length; k++) {
    const [, x, y] = found[swap ? found.length - 1 - k : k];
    if (Math.abs(x - lx) <= eps && Math.abs(y - ly) <= eps) continue;
    out.push(x, y);
    lx = x;
    ly = y;
  }
  return out;
}

/**
 * The pieces of a polygon in the triangles of the lattice.
 * @param {ArrayLike<number>[]} rings the outer ring counter-clockwise, then the holes clockwise (flat, not closed)
 * @param {number} step
 * @returns {number[][][]|null} polygons (outer ring, holes), each inside one lattice triangle, with a vertex wherever the
 *   outline of the polygon touches the border of that triangle, so that the pieces on both sides of a line meet
 *   without T-junctions; null when the outline crosses itself and no pieces can be told apart
 */
export function latticePieces(rings, step) {
  const eps = step * ON_LATTICE;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (let k = 0; k < ring.length; k += 2) {
      if (ring[k] < minX) minX = ring[k];
      if (ring[k] > maxX) maxX = ring[k];
      if (ring[k + 1] < minY) minY = ring[k + 1];
      if (ring[k + 1] > maxY) maxY = ring[k + 1];
    }
  }
  if (!(maxX > minX && maxY > minY)) return [];
  const i0 = Math.floor((minX + eps) / step);
  const j0 = Math.floor((minY + eps) / step);
  const W = Math.floor((maxX - eps) / step) - i0 + 1;
  const H = Math.floor((maxY - eps) / step) - j0 + 1;
  // Per lattice triangle (half 0 south-east of the diagonal, 1 north-west): edges inside it, points of the outline on its border
  const cells = new Array(W * H * 2);
  const cellAt = (i, j, half) => {
    i -= i0;
    j -= j0;
    if (i < 0 || j < 0 || i >= W || j >= H) return null;
    const k = (j * W + i) * 2 + half;
    return cells[k] || (cells[k] = { edges: [], points: [] });
  };
  const near = (v) => {
    const k = Math.round(v / step);
    return Math.abs(v - k * step) <= eps ? k : null;
  };
  const touch = (x, y) => {
    const kx = near(x);
    const ky = near(y);
    if (kx !== null && ky !== null) return; // a post is a corner of its triangles anyway
    let a = null;
    let b = null;
    if (kx !== null) {
      const j = Math.floor(y / step);
      a = cellAt(kx - 1, j, 0);
      b = cellAt(kx, j, 1);
    } else if (ky !== null) {
      const i = Math.floor(x / step);
      a = cellAt(i, ky - 1, 1);
      b = cellAt(i, ky, 0);
    } else if (near(x - y) !== null) {
      const i = Math.floor(x / step);
      const j = Math.floor(y / step);
      a = cellAt(i, j, 0);
      b = cellAt(i, j, 1);
    }
    if (a) a.points.push(x, y);
    if (b) b.points.push(x, y);
  };
  const cuts = [];
  for (const ring of rings) {
    const n = ring.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const bx = ring[i];
      const by = ring[i + 1];
      let x = ring[j];
      let y = ring[j + 1];
      if (x === bx && y === by) continue;
      touch(x, y);
      cuts.length = 0;
      latticeCrossings(x, y, bx, by, step, cuts);
      cuts.push(bx, by);
      for (let k = 0; k < cuts.length; k += 2) {
        const qx = cuts[k];
        const qy = cuts[k + 1];
        if (k + 2 < cuts.length) touch(qx, qy);
        const kx = near(x);
        const ky = near(y);
        const kd = near(x - y);
        // (what runs along a line is the border of the triangles beside it and found again there)
        if (!((kx !== null && kx === near(qx)) || (ky !== null && ky === near(qy)) || (kd !== null && kd === near(qx - qy)))) {
          const mx = (x + qx) / 2;
          const my = (y + qy) / 2;
          const ci = Math.floor(mx / step);
          const cj = Math.floor(my / step);
          const c = cellAt(ci, cj, mx - ci * step >= my - cj * step ? 0 : 1);
          if (!c) return null;
          c.edges.push(x, y, qx, qy);
        }
        x = qx;
        y = qy;
      }
    }
  }
  const out = [];
  const xs = [];
  for (let j = 0; j < H; j++) {
    for (let half = 0; half < 2; half++) {
      // the outline along the middles of this row of triangles
      const cy = (j + j0 + (half ? 2 / 3 : 1 / 3)) * step;
      xs.length = 0;
      for (const ring of rings) {
        for (let i = 0, n = ring.length, q = n - 2; i < n; q = i, i += 2) {
          const yi = ring[i + 1];
          const yq = ring[q + 1];
          if (yi > cy !== yq > cy) xs.push(((ring[q] - ring[i]) * (cy - yi)) / (yq - yi) + ring[i]);
        }
      }
      for (let i = 0; i < W; i++) {
        const c = cells[(j * W + i) * 2 + half];
        const x = (i + i0) * step;
        const y = (j + j0) * step;
        const corners = half ? [x, y, x + step, y + step, x, y + step] : [x, y, x + step, y, x + step, y + step];
        if (!c || !c.edges.length) {
          const cx = x + (half ? 1 / 3 : 2 / 3) * step;
          let inside = false;
          for (const v of xs) if (v > cx) inside = !inside;
          if (inside) out.push([c && c.points.length ? border(corners, c.points, step, eps) : corners]);
        } else if (!piecesIn(corners, c, step, eps, rings, out)) return null;
      }
    }
  }
  return out;
}

/** The border of a lattice triangle (three corners, counter-clockwise) with the points of the outline that lie on it. */
function border(corners, points, step, eps) {
  const list = [];
  for (let k = 0; k < 3; k++) list.push([k, corners[2 * k], corners[2 * k + 1]]);
  for (let p = 0; p < points.length; p += 2) {
    const x = points[p];
    const y = points[p + 1];
    let side = 0;
    let far = Infinity;
    for (let k = 0; k < 3; k++) {
      const q = (k + 1) % 3;
      const dx = corners[2 * q] - corners[2 * k];
      const dy = corners[2 * q + 1] - corners[2 * k + 1];
      const d = Math.abs(dx * (y - corners[2 * k + 1]) - dy * (x - corners[2 * k]));
      if (d < far) {
        far = d;
        side = k;
      }
    }
    const l = Math.max(Math.abs(x - corners[2 * side]), Math.abs(y - corners[2 * side + 1])) / step;
    list.push([side + l, x, y]);
  }
  list.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [, x, y] of list) {
    const m = out.length;
    if (m && Math.abs(out[m - 2] - x) <= eps && Math.abs(out[m - 1] - y) <= eps) continue;
    out.push(x, y);
  }
  return out;
}

/**
 * What of the polygon lies in one lattice triangle that its outline runs through: the outline and the stretches of the
 * border inside the polygon, linked into rings.
 * @returns {boolean} false when they do not link up (an outline that crosses itself)
 */
function piecesIn(corners, cell, step, eps, rings, out) {
  const nodes = border(corners, cell.points, step, eps);
  const round = nodes.length >> 1; // the nodes of the border come first
  const idOf = (x, y) => {
    for (let k = 0; k < nodes.length; k += 2) if (Math.abs(nodes[k] - x) <= eps && Math.abs(nodes[k + 1] - y) <= eps) return k >> 1;
    nodes.push(x, y);
    return (nodes.length >> 1) - 1;
  };
  const next = [];
  const link = (a, b) => (next[a] || (next[a] = [])).push(b);
  const balance = [];
  const E = cell.edges;
  const ends = [];
  for (let k = 0; k < E.length; k += 4) {
    const a = idOf(E[k], E[k + 1]);
    const b = idOf(E[k + 2], E[k + 3]);
    if (a !== b) ends.push(a, b);
  }
  for (let k = 0; k < ends.length; k += 2) {
    // a strip of no width: there and back again
    const back = next[ends[k + 1]];
    const at = back ? back.indexOf(ends[k]) : -1;
    if (at >= 0) back.splice(at, 1);
    else link(ends[k], ends[k + 1]);
  }
  const into = [];
  for (let a = 0; a < next.length; a++) for (const b of next[a] || []) (into[b] || (into[b] = [])).push(a);
  // Along the border the polygon begins and ends only where its outline comes in: walk round from a place that is known.
  let start = -1;
  let inside = false;
  for (let k = 0; k < round && start < 0; k++) {
    const o = next[k] || [];
    const i = into[k] || [];
    if (!(o.length + i.length)) continue;
    start = k;
    const q = (k + 1) % round;
    const dx = nodes[2 * q] - nodes[2 * k];
    const dy = nodes[2 * q + 1] - nodes[2 * k + 1];
    let best = Infinity;
    for (const [list, comes] of [[o, false], [i, true]]) {
      for (const e of list) {
        const ex = nodes[2 * e] - nodes[2 * k];
        const ey = nodes[2 * e + 1] - nodes[2 * k + 1];
        const a = Math.atan2(dx * ey - dy * ex, dx * ex + dy * ey);
        if (a < best) {
          best = a;
          inside = comes; // the polygon lies left of its outline
        }
      }
    }
  }
  if (start < 0) {
    start = 0;
    const q = 1 % round;
    // just inside the triangle, beside the middle of its first stretch of border
    const x = (nodes[0] + nodes[2 * q]) / 2 - (nodes[2 * q + 1] - nodes[1]) * 1e-7;
    const y = (nodes[1] + nodes[2 * q + 1]) / 2 + (nodes[2 * q] - nodes[0]) * 1e-7;
    for (const ring of rings) {
      for (let i = 0, n = ring.length, p = n - 2; i < n; p = i, i += 2) {
        if (ring[i + 1] > y !== ring[p + 1] > y && x < ((ring[p] - ring[i]) * (y - ring[i + 1])) / (ring[p + 1] - ring[i + 1]) + ring[i]) inside = !inside;
      }
    }
  }
  for (let s = 0; s < round; s++) {
    const k = (start + s) % round;
    if (s > 0 && ((next[k] || []).length + (into[k] || []).length) & 1) inside = !inside;
    cell.points[s] = inside ? 1 : 0;
  }
  for (let s = 0; s < round; s++) if (cell.points[s]) link((start + s) % round, (start + s + 1) % round);
  for (let a = 0; a < next.length; a++) {
    for (const b of next[a] || []) {
      balance[a] = (balance[a] || 0) + 1;
      balance[b] = (balance[b] || 0) - 1;
    }
  }
  for (const b of balance) if (b) return false;

  const outer = [];
  const holes = [];
  for (let a = 0; a < next.length; a++) {
    while (next[a] && next[a].length) {
      const ring = [];
      let from = -1;
      let at = a;
      let area = 0;
      do {
        const list = next[at];
        if (!list || !list.length) return false;
        let pick = 0;
        if (list.length > 1 && from >= 0) {
          // the first one clockwise from where the ring comes from: the smallest ring with the polygon on its left
          const rx = nodes[2 * from] - nodes[2 * at];
          const ry = nodes[2 * from + 1] - nodes[2 * at + 1];
          let best = Infinity;
          for (let k = 0; k < list.length; k++) {
            const ex = nodes[2 * list[k]] - nodes[2 * at];
            const ey = nodes[2 * list[k] + 1] - nodes[2 * at + 1];
            let t = -Math.atan2(rx * ey - ry * ex, rx * ex + ry * ey);
            if (t <= 0) t += 2 * Math.PI;
            if (t < best) {
              best = t;
              pick = k;
            }
          }
        }
        const to = list.splice(pick, 1)[0];
        ring.push(nodes[2 * at], nodes[2 * at + 1]);
        area += nodes[2 * at] * nodes[2 * to + 1] - nodes[2 * to] * nodes[2 * at + 1];
        from = at;
        at = to;
      } while (at !== a);
      if (ring.length < 6 || Math.abs(area) <= eps * step) continue;
      if (area > 0) outer.push([ring]);
      else holes.push(ring);
    }
  }
  for (const h of holes) {
    let home = outer.length === 1 ? outer[0] : null;
    for (let k = 0; k < outer.length && !home; k++) {
      const r = outer[k][0];
      let c = false;
      // (a corner of the hole may lie on the ring: ask for the middle of its first edge)
      const x = (h[0] + h[2]) / 2;
      const y = (h[1] + h[3]) / 2;
      for (let i = 0, n = r.length, p = n - 2; i < n; p = i, i += 2) {
        if (r[i + 1] > y !== r[p + 1] > y && x < ((r[p] - r[i]) * (y - r[i + 1])) / (r[p + 1] - r[i + 1]) + r[i]) c = !c;
      }
      if (c) home = outer[k];
    }
    if (!home) return false;
    home.push(h);
  }
  for (const p of outer) out.push(p);
  return true;
}

/**
 * The triangles of a polygon with holes, cut along the lattice: no triangle crosses a line of it, every crossing of the
 * outline is a vertex, and the triangles meet corner to corner.
 * @param {ArrayLike<number>[]} rings as for `latticePieces` @param {number} step
 * @returns {{verts: number[], tris: number[]}|null} as `triangulate` of poly.js gives them, counter-clockwise; null when the
 *   outline crosses itself
 */
export function cutPolygon(rings, step) {
  const pieces = latticePieces(rings, step);
  if (!pieces) return null;
  const verts = [];
  const tris = [];
  const rows = new Map(); // x -> y -> vertex: the pieces share theirs
  const vertex = (x, y) => {
    let col = rows.get(x);
    if (!col) rows.set(x, (col = new Map()));
    let v = col.get(y);
    if (v === undefined) {
      col.set(y, (v = verts.length >> 1));
      verts.push(x, y);
    }
    return v;
  };
  const ids = [];
  for (const piece of pieces) {
    ids.length = 0;
    for (const ring of piece) for (let k = 0; k < ring.length; k += 2) ids.push(vertex(ring[k], ring[k + 1]));
    if (ids.length === 3) {
      tris.push(ids[0], ids[1], ids[2]);
      continue;
    }
    const t = triangulate(piece).tris;
    fillEdges(t, piece, ids.length);
    for (let k = 0; k < t.length; k++) tris.push(ids[t[k]]);
  }
  return { verts, tris };
}

/**
 * earcut leaves out points that lie on a straight edge; the neighbour across the line has them as corners. Each is put
 * back by halving the triangle on whose edge it lies.
 */
function fillEdges(t, piece, count) {
  const used = new Uint8Array(count);
  let left = count;
  for (let k = 0; k < t.length; k++) {
    if (!used[t[k]]) left--;
    used[t[k]] = 1;
  }
  if (!left) return;
  const at = [];
  for (const ring of piece) for (let k = 0; k < ring.length; k++) at.push(ring[k]);
  for (let v = 0; v < count; v++) {
    if (used[v]) continue;
    const x = at[2 * v];
    const y = at[2 * v + 1];
    let best = -1;
    let away = Infinity;
    for (let k = 0; k < t.length; k++) {
      const p = t[k];
      const q = t[k % 3 === 2 ? k - 2 : k + 1];
      const dx = at[2 * q] - at[2 * p];
      const dy = at[2 * q + 1] - at[2 * p + 1];
      const l2 = dx * dx + dy * dy;
      const s = ((x - at[2 * p]) * dx + (y - at[2 * p + 1]) * dy) / l2;
      if (!(s > 0 && s < 1)) continue;
      const d = Math.abs(dx * (y - at[2 * p + 1]) - dy * (x - at[2 * p])) / Math.sqrt(l2);
      if (d < away) {
        away = d;
        best = k;
      }
    }
    if (best < 0 || away > 1e-3) continue; // (a point given twice)
    const o = best - (best % 3);
    const q = o + ((best + 1) % 3);
    // (v, q, r) is new, (p, v, r) takes the place of the old one
    t.push(v, t[q], t[o + ((best + 2) % 3)]);
    t[q] = v;
  }
}
