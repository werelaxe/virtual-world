/**
 * Sparse polygoniser for implicit sculpts: an octree descent finds the narrow band of the surface (the field is
 * sampled only there), surface nets place one vertex per crossed cell, then vertices are pulled onto the true
 * surface and take the gradient of the field as their normal.
 *
 * The sampling of the band and the refinement of vertices are pure per-item work and can be spread over worker
 * threads (see pool.js); everything is deterministic and independent of the number of threads.
 */

const BS = 16, B3 = BS * BS * BS, ROOT = 64;

/** The lattice that covers `bounds` with cells of `cell` metres, in whole root blocks. */
export function makeGrid(bounds, cell) {
  const n = [0, 1, 2].map((i) => Math.ceil((bounds[i + 3] - bounds[i]) / cell / ROOT) * ROOT);
  const o = [0, 1, 2].map((i) => (bounds[i] + bounds[i + 3]) / 2 - n[i] * cell / 2);
  return { o, h: cell, n, nb: n.map((v) => v / BS + 1) };   // one spare block holds the samples of the far faces
}

export function rootsOf(grid) {
  const roots = [];
  for (let k = 0; k < grid.n[2]; k += ROOT) for (let j = 0; j < grid.n[1]; j += ROOT) for (let i = 0; i < grid.n[0]; i += ROOT) roots.push(i, j, k);
  return roots;
}

/**
 * Sample the field in the band of the surface under the given root blocks.
 * @returns {Map<number, Float32Array>} block key -> 16^3 samples owned by the block (NaN where not sampled)
 */
export function sampleBand(field, grid, roots, { safety = 1.25, slack = 0 } = {}) {
  const { o, h, nb } = grid;
  const [ox, oy, oz] = o, nbx = nb[0], nby = nb[1];
  const blocks = new Map();
  let lastKey = -1, last = null, evals = 0;
  slack += field.slack || 0;
  const sample = (i, j, k) => {
    const key = (i >> 4) + nbx * ((j >> 4) + nby * (k >> 4));
    if (key !== lastKey) {
      last = blocks.get(key);
      if (!last) { last = new Float32Array(B3).fill(NaN); blocks.set(key, last); }
      lastKey = key;
    }
    const q = (i & 15) + 16 * ((j & 15) + 16 * (k & 15));
    let v = last[q];
    if (v !== v) { v = field(ox + i * h, oy + j * h, oz + k * h); last[q] = v; evals++; }
    return v;
  };
  const descend = (i0, j0, k0, s) => {
    const q = s >> 1;
    const v = sample(i0 + q, j0 + q, k0 + q);
    if (Math.abs(v) > s * h * 0.8660254 * safety + slack) return;
    if (s === 2) {
      for (let c = 0; c < 27; c++) sample(i0 + c % 3, j0 + ((c / 3) | 0) % 3, k0 + ((c / 9) | 0));
      return;
    }
    for (let c = 0; c < 8; c++) descend(i0 + (c & 1 ? q : 0), j0 + (c & 2 ? q : 0), k0 + (c & 4 ? q : 0), q);
  };
  for (let r = 0; r < roots.length; r += 3) descend(roots[r], roots[r + 1], roots[r + 2], ROOT);
  blocks.evals = evals;
  return blocks;
}

/**
 * The lattice points round the gaps that surfaceNets reported and that are not sampled yet. A field that runs high
 * somewhere (thin ellipsoids do) can hide a bit of surface from the descent; these points close the hole.
 */
export function pointsRound(grid, blocks, gaps) {
  const { n, nb } = grid, want = new Set(), out = [];
  for (let g = 0; g < gaps.length; g += 3) {
    for (let k = gaps[g + 2] - 2; k <= gaps[g + 2] + 3; k++) for (let j = gaps[g + 1] - 2; j <= gaps[g + 1] + 3; j++) for (let i = gaps[g] - 2; i <= gaps[g] + 3; i++) {
      if (i < 0 || j < 0 || k < 0 || i > n[0] || j > n[1] || k > n[2]) continue;
      const id = i + 4096 * (j + 4096 * k);
      if (want.has(id)) continue;
      want.add(id);
      const b = blocks.get((i >> 4) + nb[0] * ((j >> 4) + nb[1] * (k >> 4)));
      if (!b || Number.isNaN(b[(i & 15) + 16 * ((j & 15) + 16 * (k & 15))])) out.push(i, j, k);
    }
  }
  return Int32Array.from(out);
}

/** Put sampled values into the blocks. */
export function putSamples(grid, blocks, points, values) {
  for (let p = 0; p < values.length; p++) {
    const i = points[p * 3], j = points[p * 3 + 1], k = points[p * 3 + 2], key = (i >> 4) + grid.nb[0] * ((j >> 4) + grid.nb[1] * (k >> 4));
    let b = blocks.get(key);
    if (!b) { b = new Float32Array(B3).fill(NaN); blocks.set(key, b); }
    b[(i & 15) + 16 * ((j & 15) + 16 * (k & 15))] = values[p];
  }
}

/** Merge block maps sampled by different workers (the same lattice point always holds the same value). */
export function mergeBlocks(maps) {
  const out = new Map();
  let evals = 0;
  for (const m of maps) {
    evals += m.evals || 0;
    for (const [key, arr] of m) {
      const have = out.get(key);
      if (!have) out.set(key, arr);
      else for (let i = 0; i < B3; i++) if (have[i] !== have[i]) have[i] = arr[i];
    }
  }
  out.evals = evals;
  return out;
}

/**
 * Surface nets over the sampled band.
 * @returns {{pos: Float32Array, grad: Float32Array, idx: Uint32Array, gaps: number[]}}
 */
export function surfaceNets(grid, blocks) {
  const { o, h, nb } = grid;
  const nbx = nb[0], nby = nb[1], nbz = nb[2];
  const S = BS + 1, S2 = S * S;
  const local = new Float32Array(S * S * S);
  let cap = 1 << 16, nv = 0;
  let pos = new Float32Array(cap * 3), grad = new Float32Array(cap * 3);
  const ids = new Map();                 // block key -> Int32Array(B3) of vertex ids
  const keys = [...blocks.keys()].sort((a, b) => a - b);
  for (const key of keys) {
    const bx = key % nbx, by = Math.floor(key / nbx) % nby, bz = Math.floor(key / (nbx * nby));
    // gather the 17^3 corners of this block from itself and its seven upper neighbours
    local.fill(NaN);
    for (let c = 0; c < 8; c++) {
      const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
      if (bx + dx >= nbx || by + dy >= nby || bz + dz >= nbz) continue;
      const src = blocks.get(key + dx + nbx * (dy + nby * dz));
      if (!src) continue;
      const nx = dx ? 1 : BS, ny = dy ? 1 : BS, nz = dz ? 1 : BS;
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
        const so = 16 * (j + 16 * k), lo = (dx ? BS : 0) + S * ((dy ? BS : j) + S * (dz ? BS : k));
        for (let i = 0; i < nx; i++) local[lo + i] = src[so + i];
      }
    }
    let vid = null;
    for (let k = 0; k < BS; k++) for (let j = 0; j < BS; j++) for (let i = 0; i < BS; i++) {
      const q = i + S * (j + S * k);
      const v0 = local[q], v1 = local[q + 1], v2 = local[q + S], v3 = local[q + S + 1];
      const v4 = local[q + S2], v5 = local[q + S2 + 1], v6 = local[q + S2 + S], v7 = local[q + S2 + S + 1];
      const sum = v0 + v1 + v2 + v3 + v4 + v5 + v6 + v7;
      if (sum !== sum) continue;                       // a corner was not sampled: no surface here
      const mask = (v0 < 0 ? 1 : 0) | (v1 < 0 ? 2 : 0) | (v2 < 0 ? 4 : 0) | (v3 < 0 ? 8 : 0) | (v4 < 0 ? 16 : 0) | (v5 < 0 ? 32 : 0) | (v6 < 0 ? 64 : 0) | (v7 < 0 ? 128 : 0);
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      // the twelve edges: crossings averaged
      if ((v0 < 0) !== (v1 < 0)) { sx += v0 / (v0 - v1); n++; }
      if ((v2 < 0) !== (v3 < 0)) { sx += v2 / (v2 - v3); sy += 1; n++; }
      if ((v4 < 0) !== (v5 < 0)) { sx += v4 / (v4 - v5); sz += 1; n++; }
      if ((v6 < 0) !== (v7 < 0)) { sx += v6 / (v6 - v7); sy += 1; sz += 1; n++; }
      if ((v0 < 0) !== (v2 < 0)) { sy += v0 / (v0 - v2); n++; }
      if ((v1 < 0) !== (v3 < 0)) { sy += v1 / (v1 - v3); sx += 1; n++; }
      if ((v4 < 0) !== (v6 < 0)) { sy += v4 / (v4 - v6); sz += 1; n++; }
      if ((v5 < 0) !== (v7 < 0)) { sy += v5 / (v5 - v7); sx += 1; sz += 1; n++; }
      if ((v0 < 0) !== (v4 < 0)) { sz += v0 / (v0 - v4); n++; }
      if ((v1 < 0) !== (v5 < 0)) { sz += v1 / (v1 - v5); sx += 1; n++; }
      if ((v2 < 0) !== (v6 < 0)) { sz += v2 / (v2 - v6); sy += 1; n++; }
      if ((v3 < 0) !== (v7 < 0)) { sz += v3 / (v3 - v7); sx += 1; sy += 1; n++; }
      if (nv === cap) {
        cap *= 2;
        const p2 = new Float32Array(cap * 3); p2.set(pos); pos = p2;
        const g2 = new Float32Array(cap * 3); g2.set(grad); grad = g2;
      }
      pos[nv * 3] = o[0] + (bx * BS + i + sx / n) * h;
      pos[nv * 3 + 1] = o[1] + (by * BS + j + sy / n) * h;
      pos[nv * 3 + 2] = o[2] + (bz * BS + k + sz / n) * h;
      grad[nv * 3] = (v1 - v0 + v3 - v2 + v5 - v4 + v7 - v6);
      grad[nv * 3 + 1] = (v2 - v0 + v3 - v1 + v6 - v4 + v7 - v5);
      grad[nv * 3 + 2] = (v4 - v0 + v5 - v1 + v6 - v2 + v7 - v3);
      if (!vid) { vid = new Int32Array(B3).fill(-1); ids.set(key, vid); }
      vid[i + 16 * (j + 16 * k)] = nv++;
    }
  }
  // quads: one per crossed lattice edge, joining the four cells round it
  let qcap = nv * 6 + 1024, ni = 0;
  const gaps = [];                       // lattice points where the surface leaves the sampled band
  let idx = new Uint32Array(qcap);
  const vertexAt = (i, j, k) => {
    if (i < 0 || j < 0 || k < 0) return -1;
    const a = ids.get((i >> 4) + nbx * ((j >> 4) + nby * (k >> 4)));
    return a ? a[(i & 15) + 16 * ((j & 15) + 16 * (k & 15))] : -1;
  };
  const valueAt = (i, j, k) => {
    const a = blocks.get((i >> 4) + nbx * ((j >> 4) + nby * (k >> 4)));
    return a ? a[(i & 15) + 16 * ((j & 15) + 16 * (k & 15))] : NaN;
  };
  const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const key of keys) {
    const src = blocks.get(key);
    const bx = key % nbx, by = Math.floor(key / nbx) % nby, bz = Math.floor(key / (nbx * nby));
    for (let k = 0; k < BS; k++) for (let j = 0; j < BS; j++) for (let i = 0; i < BS; i++) {
      const v0 = src[i + 16 * (j + 16 * k)];
      if (v0 !== v0) continue;
      const gi = bx * BS + i, gj = by * BS + j, gk = bz * BS + k;
      for (let a = 0; a < 3; a++) {
        const v1 = a === 0 ? (i < 15 ? src[i + 1 + 16 * (j + 16 * k)] : valueAt(gi + 1, gj, gk))
          : a === 1 ? (j < 15 ? src[i + 16 * (j + 1 + 16 * k)] : valueAt(gi, gj + 1, gk))
            : (k < 15 ? src[i + 16 * (j + 16 * (k + 1))] : valueAt(gi, gj, gk + 1));
        if (v1 !== v1 || (v0 < 0) === (v1 < 0)) continue;
        const B = AX[(a + 1) % 3], C = AX[(a + 2) % 3];
        const q0 = vertexAt(gi - B[0] - C[0], gj - B[1] - C[1], gk - B[2] - C[2]);
        const q1 = vertexAt(gi - C[0], gj - C[1], gk - C[2]);
        const q2 = vertexAt(gi, gj, gk);
        const q3 = vertexAt(gi - B[0], gj - B[1], gk - B[2]);
        if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) { gaps.push(gi, gj, gk); continue; }
        if (ni + 6 > qcap) { qcap *= 2; const n2 = new Uint32Array(qcap); n2.set(idx); idx = n2; }
        // split along the shorter diagonal; the winding faces away from the negative side
        const d02 = (pos[q0 * 3] - pos[q2 * 3]) ** 2 + (pos[q0 * 3 + 1] - pos[q2 * 3 + 1]) ** 2 + (pos[q0 * 3 + 2] - pos[q2 * 3 + 2]) ** 2;
        const d13 = (pos[q1 * 3] - pos[q3 * 3]) ** 2 + (pos[q1 * 3 + 1] - pos[q3 * 3 + 1]) ** 2 + (pos[q1 * 3 + 2] - pos[q3 * 3 + 2]) ** 2;
        const flip = v0 >= 0;
        if (d02 <= d13) {
          if (!flip) { idx[ni++] = q0; idx[ni++] = q1; idx[ni++] = q2; idx[ni++] = q0; idx[ni++] = q2; idx[ni++] = q3; }
          else { idx[ni++] = q0; idx[ni++] = q2; idx[ni++] = q1; idx[ni++] = q0; idx[ni++] = q3; idx[ni++] = q2; }
        } else if (!flip) { idx[ni++] = q0; idx[ni++] = q1; idx[ni++] = q3; idx[ni++] = q1; idx[ni++] = q2; idx[ni++] = q3; }
        else { idx[ni++] = q0; idx[ni++] = q3; idx[ni++] = q1; idx[ni++] = q1; idx[ni++] = q3; idx[ni++] = q2; }
      }
    }
  }
  return { pos: pos.slice(0, nv * 3), grad: grad.slice(0, nv * 3), idx: idx.slice(0, ni), gaps };
}

/**
 * Pull vertices onto the surface (two Newton steps limited to `maxMove`) and take the field gradient as the
 * normal. Works in place on a range of vertices.
 */
export function refineVertices(field, pos, grad, nrm, from, to, { maxMove, eps }) {
  const e = eps, K = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
  for (let v = from; v < to; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const x0 = x, y0 = y, z0 = z;
    // first step with the gradient the lattice already knows
    let gx = grad[v * 3], gy = grad[v * 3 + 1], gz = grad[v * 3 + 2];
    let gl = Math.hypot(gx, gy, gz) || 1;
    gx /= gl; gy /= gl; gz /= gl;
    let d = field(x, y, z);
    let step = Math.max(-maxMove, Math.min(maxMove, d));
    x -= gx * step; y -= gy * step; z -= gz * step;
    // second step and the normal from a tetrahedron of samples
    let f0 = 0, nx = 0, ny = 0, nz = 0;
    for (let c = 0; c < 4; c++) {
      const k = K[c], f = field(x + k[0] * e, y + k[1] * e, z + k[2] * e);
      f0 += f * 0.25; nx += k[0] * f; ny += k[1] * f; nz += k[2] * f;
    }
    gl = Math.hypot(nx, ny, nz);
    if (gl > 1e-12) {
      nx /= gl; ny /= gl; nz /= gl;
      const slope = gl / (4 * e);                      // |grad f|, below 1 where the field was scaled down
      step = Math.max(-maxMove, Math.min(maxMove, f0 / Math.max(slope, 0.5)));
      x -= nx * step; y -= ny * step; z -= nz * step;
    } else { nx = gx; ny = gy; nz = gz; }
    // never leave the neighbourhood of the cell (thin sheets have another surface close by)
    const mx = x - x0, my = y - y0, mz = z - z0, ml = Math.hypot(mx, my, mz);
    if (ml > maxMove) { const s = maxMove / ml; x = x0 + mx * s; y = y0 + my * s; z = z0 + mz * s; }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    nrm[v * 3] = nx; nrm[v * 3 + 1] = ny; nrm[v * 3 + 2] = nz;
  }
}

/** Openness of the field along the normal at several reaches: 1 in the open, 0 in a hollow. */
export function openness(field, pos, nrm, ao, radii, eps) {
  const k = radii.length;
  for (let v = 0, n = pos.length / 3; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
    // fields that were scaled down run low: divide by their slope at the surface
    const slope = Math.max(0.15, Math.min(1, (field(x + nx * eps, y + ny * eps, z + nz * eps) - field(x - nx * eps, y - ny * eps, z - nz * eps)) / (2 * eps)));
    for (let r = 0; r < k; r++) {
      const h = radii[r], f = field(x + nx * h, y + ny * h, z + nz * h) / (h * slope);
      ao[v * k + r] = f < 0 ? 0 : f > 1 ? 1 : f;
    }
  }
}

/** Sum of `size`-vectors `src` over the neighbours of every vertex, and how many there were (each edge counts twice). */
function gather(idx, src, size, nv) {
  const sum = new Float64Array(nv * size), cnt = new Float64Array(nv);
  for (let t = 0; t < idx.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = idx[t + e], b = idx[t + (e + 1) % 3];
      for (let c = 0; c < size; c++) { sum[a * size + c] += src[b * size + c]; sum[b * size + c] += src[a * size + c]; }
      cnt[a]++; cnt[b]++;
    }
  }
  return { sum, cnt };
}

/**
 * Clean the creases. Where two masses meet, the gradient of the field jumps from one to the other and a single vertex may
 * take either side: such vertices are laid between their neighbours and take the normal of the mesh, so a crease is a
 * quiet dark line and not a row of dots.
 */
export function tidyCreases(pos, nrm, idx) {
  const nv = pos.length / 3, geo = new Float64Array(nv * 3);
  const faceNormals = () => {
    geo.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      geo[a] += x; geo[a + 1] += y; geo[a + 2] += z; geo[b] += x; geo[b + 1] += y; geo[b + 2] += z; geo[c] += x; geo[c + 1] += y; geo[c + 2] += z;
    }
    for (let v = 0; v < nv; v++) { const l = Math.hypot(geo[v * 3], geo[v * 3 + 1], geo[v * 3 + 2]) || 1; geo[v * 3] /= l; geo[v * 3 + 1] /= l; geo[v * 3 + 2] /= l; }
  };
  const agree = (v) => geo[v * 3] * nrm[v * 3] + geo[v * 3 + 1] * nrm[v * 3 + 1] + geo[v * 3 + 2] * nrm[v * 3 + 2];
  faceNormals();
  const { sum, cnt } = gather(idx, pos, 3, nv);
  let moved = 0;
  for (let v = 0; v < nv; v++) if (cnt[v] && agree(v) < 0.86) { for (let c = 0; c < 3; c++) pos[v * 3 + c] = 0.4 * pos[v * 3 + c] + 0.6 * sum[v * 3 + c] / cnt[v]; moved++; }
  faceNormals();
  for (let v = 0; v < nv; v++) {
    let w = (agree(v) - 0.82) / 0.14;
    w = w < 0 ? 0 : w > 1 ? 1 : w;
    let l = 0;
    for (let c = 0; c < 3; c++) { nrm[v * 3 + c] = nrm[v * 3 + c] * w + geo[v * 3 + c] * (1 - w); l += nrm[v * 3 + c] ** 2; }
    l = Math.sqrt(l) || 1;
    for (let c = 0; c < 3; c++) nrm[v * 3 + c] /= l;
  }
  return moved;
}

/** One gentle smoothing of per-vertex values over the mesh. */
export function relax(values, size, idx, amount = 0.5) {
  const nv = values.length / size, { sum, cnt } = gather(idx, values, size, nv);
  for (let v = 0; v < nv; v++) if (cnt[v]) for (let c = 0; c < size; c++) values[v * size + c] = (1 - amount) * values[v * size + c] + amount * sum[v * size + c] / cnt[v];
}

