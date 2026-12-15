/**
 * Spatial lookups shared by the mesh workers (which build them) and the main thread (which queries them).
 * Everything is plain typed arrays, so the structures cross the worker boundary by transfer.
 *
 * - `buildPolyGrid` / `classify`: which polygon of a set covers a point (ground: road, water, else land);
 * - `buildItemGrid`: a uniform grid of item indices (wall segments, roof triangles);
 * - `triHeightAt`: highest triangle surface under a point; `pushOutOfSegments`: a circle against one-sided
 *   wall segments.
 */

/**
 * @typedef {Object} PolyGrid
 * @property {number} size side of the square the grid covers (same unit as the coordinates)
 * @property {number} n cells per side
 * @property {Int32Array} cell per cell: polygon index + 1 when one polygon covers the whole cell, 0 when none
 *   does, -1 when the cell is mixed (see `start` / `items`)
 * @property {Uint32Array} start CSR offsets of the candidate lists of mixed cells (length n * n + 1)
 * @property {Uint32Array} items candidate polygon indices
 * @property {Float32Array} coords all rings, flat x, y
 * @property {Uint32Array} ringStart offset of each ring in `coords` (in numbers), plus a final sentinel
 * @property {Uint32Array} polyRing index of the first ring of each polygon, plus a final sentinel
 */

/**
 * Build a point-location grid over the square `[0, size]²` for a set of mutually disjoint polygons.
 * @param {number} size
 * @param {number} n cells per side
 * @param {ArrayLike<number>[][]} polys polygons (arrays of rings, flat coordinates)
 * @returns {PolyGrid}
 */
export function buildPolyGrid(size, n, polys) {
  const cs = size / n;
  const cell = new Int32Array(n * n);
  let total = 0;
  let ringCount = 0;
  for (const p of polys) {
    for (const r of p) {
      total += r.length;
      ringCount++;
    }
  }
  const coords = new Float32Array(total);
  const ringStart = new Uint32Array(ringCount + 1);
  const polyRing = new Uint32Array(polys.length + 1);
  let o = 0;
  let ri = 0;
  for (let p = 0; p < polys.length; p++) {
    polyRing[p] = ri;
    for (const r of polys[p]) {
      ringStart[ri++] = o;
      for (let k = 0; k < r.length; k++) coords[o++] = r[k];
    }
  }
  ringStart[ri] = o;
  polyRing[polys.length] = ri;

  // 1. Cells crossed by an edge are mixed; remember which polygons cross them.
  const pairs = []; // cell, poly
  const last = new Int32Array(n * n).fill(-1);
  const clampCell = (v) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  const pad = cs * 1e-3;
  for (let p = 0; p < polys.length; p++) {
    for (const r of polys[p]) {
      const m = r.length;
      for (let i = 0, j = m - 2; i < m; j = i, i += 2) {
        const ax = r[j];
        const ay = r[j + 1];
        const bx = r[i];
        const by = r[i + 1];
        const cx0 = clampCell(Math.floor((Math.min(ax, bx) - pad) / cs));
        const cx1 = clampCell(Math.floor((Math.max(ax, bx) + pad) / cs));
        const cy0 = clampCell(Math.floor((Math.min(ay, by) - pad) / cs));
        const cy1 = clampCell(Math.floor((Math.max(ay, by) + pad) / cs));
        const dx = bx - ax;
        const dy = by - ay;
        for (let cy = cy0; cy <= cy1; cy++) {
          // x range of the segment inside this row of cells
          let x0 = Math.min(ax, bx);
          let x1 = Math.max(ax, bx);
          if (cy0 !== cy1 && Math.abs(dy) > 1e-9) {
            const ya = cy * cs - pad;
            const yb = (cy + 1) * cs + pad;
            let ta = (ya - ay) / dy;
            let tb = (yb - ay) / dy;
            if (ta > tb) {
              const t = ta;
              ta = tb;
              tb = t;
            }
            ta = Math.max(0, ta);
            tb = Math.min(1, tb);
            if (ta > tb) continue;
            const xa = ax + dx * ta;
            const xb = ax + dx * tb;
            x0 = Math.min(xa, xb);
            x1 = Math.max(xa, xb);
          }
          const c0 = Math.max(cx0, clampCell(Math.floor((x0 - pad) / cs)));
          const c1 = Math.min(cx1, clampCell(Math.floor((x1 + pad) / cs)));
          for (let cx = c0; cx <= c1; cx++) {
            const c = cy * n + cx;
            cell[c] = -1;
            if (last[c] !== p) {
              last[c] = p;
              pairs.push(c, p);
            }
          }
        }
      }
    }
  }

  // 2. Cells that no edge crosses lie wholly inside or outside each polygon: scanline through cell centres.
  const xs = [];
  for (let p = 0; p < polys.length; p++) {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const r of polys[p]) {
      for (let k = 1; k < r.length; k += 2) {
        if (r[k] < minY) minY = r[k];
        if (r[k] > maxY) maxY = r[k];
      }
    }
    const cy0 = clampCell(Math.floor(minY / cs));
    const cy1 = clampCell(Math.floor(maxY / cs));
    for (let cy = cy0; cy <= cy1; cy++) {
      const y = (cy + 0.5) * cs;
      xs.length = 0;
      for (const r of polys[p]) {
        const m = r.length;
        for (let i = 0, j = m - 2; i < m; j = i, i += 2) {
          const yi = r[i + 1];
          const yj = r[j + 1];
          if (yi > y !== yj > y) xs.push(((r[j] - r[i]) * (y - yi)) / (yj - yi) + r[i]);
        }
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = clampCell(Math.ceil(xs[k] / cs - 0.5));
        const c1 = clampCell(Math.floor(xs[k + 1] / cs - 0.5));
        for (let cx = c0; cx <= c1; cx++) {
          const c = cy * n + cx;
          if (cell[c] === 0) cell[c] = p + 1;
        }
      }
    }
  }

  // 3. Candidate lists of the mixed cells.
  const start = new Uint32Array(n * n + 1);
  for (let k = 0; k < pairs.length; k += 2) start[pairs[k] + 1]++;
  for (let c = 0; c < n * n; c++) start[c + 1] += start[c];
  const items = new Uint32Array(pairs.length >> 1);
  const fill = start.slice(0, n * n);
  for (let k = 0; k < pairs.length; k += 2) items[fill[pairs[k]]++] = pairs[k + 1];
  return { size, n, cell, start, items, coords, ringStart, polyRing };
}

/** Even-odd test of a point against polygon `p` of a PolyGrid. */
export function pointInGridPoly(g, p, x, y) {
  const coords = g.coords;
  let inside = false;
  for (let r = g.polyRing[p], re = g.polyRing[p + 1]; r < re; r++) {
    const s = g.ringStart[r];
    const e = g.ringStart[r + 1];
    for (let i = s, j = e - 2; i < e; j = i, i += 2) {
      const yi = coords[i + 1];
      const yj = coords[j + 1];
      if (yi > y !== yj > y && x < ((coords[j] - coords[i]) * (y - yi)) / (yj - yi) + coords[i]) inside = !inside;
    }
  }
  return inside;
}

/**
 * Index of the polygon that contains a point, or -1.
 * @param {PolyGrid} g @param {number} x @param {number} y
 */
export function classify(g, x, y) {
  const n = g.n;
  const cs = g.size / n;
  let cx = Math.floor(x / cs);
  let cy = Math.floor(y / cs);
  cx = cx < 0 ? 0 : cx >= n ? n - 1 : cx;
  cy = cy < 0 ? 0 : cy >= n ? n - 1 : cy;
  const c = cy * n + cx;
  const v = g.cell[c];
  if (v >= 0) return v - 1;
  for (let k = g.start[c], e = g.start[c + 1]; k < e; k++) {
    const p = g.items[k];
    if (pointInGridPoly(g, p, x, y)) return p;
  }
  return -1;
}

/**
 * @typedef {Object} ItemGrid
 * @property {number} minX @property {number} minZ @property {number} cell cell size
 * @property {number} cols @property {number} rows
 * @property {Uint32Array} start CSR offsets, length cols * rows + 1
 * @property {Uint32Array} items item indices
 */

/**
 * Uniform grid over the bounding boxes of `count` items stored `stride` numbers apart. `ox, oz` are the offsets
 * of the first x and z inside an item and `points` the number of (x, z) points per item, `step` numbers apart.
 * @returns {ItemGrid|null} null when there are no items
 */
export function buildItemGrid(data, count, stride, ox, oz, points, step, cell) {
  if (count === 0) return null;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let k = 0; k < count; k++) {
    for (let p = 0; p < points; p++) {
      const x = data[k * stride + ox + p * step];
      const z = data[k * stride + oz + p * step];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  const cols = Math.max(1, Math.ceil((maxX - minX) / cell + 1e-6));
  const rows = Math.max(1, Math.ceil((maxZ - minZ) / cell + 1e-6));
  const start = new Uint32Array(cols * rows + 1);
  const range = new Int32Array(count * 4);
  for (let k = 0; k < count; k++) {
    let x0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let z1 = -Infinity;
    for (let p = 0; p < points; p++) {
      const x = data[k * stride + ox + p * step];
      const z = data[k * stride + oz + p * step];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    const c0 = Math.min(cols - 1, Math.max(0, Math.floor((x0 - minX) / cell)));
    const c1 = Math.min(cols - 1, Math.max(0, Math.floor((x1 - minX) / cell)));
    const r0 = Math.min(rows - 1, Math.max(0, Math.floor((z0 - minZ) / cell)));
    const r1 = Math.min(rows - 1, Math.max(0, Math.floor((z1 - minZ) / cell)));
    range[k * 4] = c0;
    range[k * 4 + 1] = c1;
    range[k * 4 + 2] = r0;
    range[k * 4 + 3] = r1;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) start[r * cols + c + 1]++;
  }
  for (let c = 0; c < cols * rows; c++) start[c + 1] += start[c];
  const items = new Uint32Array(start[cols * rows]);
  const fill = start.slice(0, cols * rows);
  for (let k = 0; k < count; k++) {
    for (let r = range[k * 4 + 2]; r <= range[k * 4 + 3]; r++) {
      for (let c = range[k * 4]; c <= range[k * 4 + 1]; c++) items[fill[r * cols + c]++] = k;
    }
  }
  return { minX, minZ, cell, cols, rows, start, items };
}

/**
 * Highest point of a set of triangles above (x, z) that is not higher than `yMax`.
 * @param {ItemGrid|null} grid grid over the triangles
 * @param {Float32Array} tris 9 numbers per triangle: x, y, z of three corners (y up)
 * @param {number} x @param {number} z @param {number} yMax
 * @returns {number} the height, or -Infinity when no triangle is under the point
 */
export function triHeightAt(grid, tris, x, z, yMax) {
  if (!grid) return -Infinity;
  const cx = Math.floor((x - grid.minX) / grid.cell);
  const cz = Math.floor((z - grid.minZ) / grid.cell);
  if (cx < 0 || cz < 0 || cx >= grid.cols || cz >= grid.rows) return -Infinity;
  const c = cz * grid.cols + cx;
  let best = -Infinity;
  for (let k = grid.start[c], e = grid.start[c + 1]; k < e; k++) {
    const o = grid.items[k] * 9;
    const ax = tris[o];
    const az = tris[o + 2];
    const bx = tris[o + 3];
    const bz = tris[o + 5];
    const qx = tris[o + 6];
    const qz = tris[o + 8];
    const d = (bz - qz) * (ax - qx) + (qx - bx) * (az - qz);
    if (d > -1e-9 && d < 1e-9) continue; // vertical in plan
    const u = ((bz - qz) * (x - qx) + (qx - bx) * (z - qz)) / d;
    const v = ((qz - az) * (x - qx) + (ax - qx) * (z - qz)) / d;
    const w = 1 - u - v;
    if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
    const y = u * tris[o + 1] + v * tris[o + 4] + w * tris[o + 7];
    if (y <= yMax && y > best) best = y;
  }
  return best;
}

/**
 * Push a circle out of one-sided wall segments. A segment is `[x1, z1, x2, z2, y0, y1]`; its solid side is on
 * the left of the direction (x1, z1) -> (x2, z2) seen from above with +z towards the viewer, i.e. the wall
 * blocks circles whose centre is on the side of the normal `(-(z2 - z1), x2 - x1)`. Circles whose centre is
 * behind the wall are left alone, so nothing gets trapped inside a solid.
 * A wall only blocks when it overlaps the body vertically: its top is more than `step` above the feet and its
 * bottom below the head.
 * @param {ItemGrid|null} grid @param {Float32Array} segs
 * @param {{x: number, z: number}} p position, modified in place
 * @param {number} radius @param {number} feet @param {number} head @param {number} step
 * @returns {boolean} true when the position was changed
 */
export function pushOutOfSegments(grid, segs, p, radius, feet, head, step) {
  if (!grid) return false;
  const cell = grid.cell;
  const c0 = Math.max(0, Math.floor((p.x - radius - grid.minX) / cell));
  const c1 = Math.min(grid.cols - 1, Math.floor((p.x + radius - grid.minX) / cell));
  const r0 = Math.max(0, Math.floor((p.z - radius - grid.minZ) / cell));
  const r1 = Math.min(grid.rows - 1, Math.floor((p.z + radius - grid.minZ) / cell));
  let moved = false;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const ci = r * grid.cols + c;
      for (let k = grid.start[ci], e = grid.start[ci + 1]; k < e; k++) {
        const o = grid.items[k] * 6;
        if (segs[o + 5] <= feet + step || segs[o + 4] >= head) continue;
        const ax = segs[o];
        const az = segs[o + 1];
        const dx = segs[o + 2] - ax;
        const dz = segs[o + 3] - az;
        const l2 = dx * dx + dz * dz;
        if (l2 < 1e-10) continue;
        const px = p.x - ax;
        const pz = p.z - az;
        // side: positive on the blocking side
        const side = (-dz * px + dx * pz) / Math.sqrt(l2);
        if (side < 0 || side >= radius) continue;
        let t = (px * dx + pz * dz) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = px - dx * t;
        const qz = pz - dz * t;
        const d2 = qx * qx + qz * qz;
        if (d2 >= radius * radius) continue;
        const d = Math.sqrt(d2);
        if (d > 1e-6) {
          const f = (radius - d) / d;
          p.x += qx * f;
          p.z += qz * f;
        } else {
          const l = Math.sqrt(l2);
          p.x += (-dz / l) * radius;
          p.z += (dx / l) * radius;
        }
        moved = true;
      }
    }
  }
  return moved;
}
