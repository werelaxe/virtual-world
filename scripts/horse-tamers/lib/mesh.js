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
    const was = field;
    if (s >= BS / 2 && field.local) {                  // a lighter field for this block and what lies under it
      const c = [ox + (i0 + s / 2) * h, oy + (j0 + s / 2) * h, oz + (k0 + s / 2) * h];
      if (Math.abs(field(...c)) <= s * h * 0.8660254 * safety + slack) field = field.local(c, s * h * 0.8661 + h);
    }
    down(i0, j0, k0, s);
    field = was;
  };
  const down = (i0, j0, k0, s) => {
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
 * @param {(i: number, j: number, k: number, axis: number) => boolean} [only] which crossed lattice edges make a quad
 *   (all when left out); `at(i, j, k)` and `value(i, j, k)` of the result let another lattice be joined on
 * @returns {{pos: Float32Array, grad: Float32Array, idx: Uint32Array, dropped: number, at: Function, value: Function}}
 */
export function surfaceNets(grid, blocks, only = null) {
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
  let qcap = nv * 6 + 1024, ni = 0, dropped = 0;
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
        if (v1 !== v1 || (v0 < 0) === (v1 < 0) || (only && !only(gi, gj, gk, a))) continue;
        const B = AX[(a + 1) % 3], C = AX[(a + 2) % 3];
        const q0 = vertexAt(gi - B[0] - C[0], gj - B[1] - C[1], gk - B[2] - C[2]);
        const q1 = vertexAt(gi - C[0], gj - C[1], gk - C[2]);
        const q2 = vertexAt(gi, gj, gk);
        const q3 = vertexAt(gi - B[0], gj - B[1], gk - B[2]);
        if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) { dropped++; if (process.env.SCULPT_DEBUG && dropped <= 60) console.log('dropped at', (grid.o[0] + gi * grid.h).toFixed(3), (grid.o[1] + gj * grid.h).toFixed(3), (grid.o[2] + gk * grid.h).toFixed(3)); continue; }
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
  return { pos: pos.slice(0, nv * 3), grad: grad.slice(0, nv * 3), idx: idx.slice(0, ni), dropped, at: vertexAt, value: valueAt };
}

/**
 * Pull vertices onto the surface (two Newton steps limited to `maxMove`) and take the field gradient as the
 * normal. Works in place on a range of vertices.
 */
export function refineVertices(field, pos, grad, nrm, from, to, opts) {
  // runs of vertices that lie close together share a light local field
  const B = opts.block || 0, reach = opts.maxMove + 2 * opts.eps + Math.max(0, ...(opts.aoRadii || [0]));
  for (let a = from; a < to;) {
    const lo = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], hi = lo.slice();
    let b = a + 1;
    if (!field.local || !B) b = to;
    else for (; b < to; b++) {
      let ok = true;
      for (let k = 0; k < 3; k++) if (Math.max(hi[k], pos[b * 3 + k]) - Math.min(lo[k], pos[b * 3 + k]) > B) { ok = false; break; }
      if (!ok) break;
      for (let k = 0; k < 3; k++) { const v = pos[b * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    }
    const f = b - a > 12 && field.local && B ? field.local([0, 1, 2].map((k) => (lo[k] + hi[k]) / 2), Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + reach) : field;
    refineRun(f, pos, grad, nrm, a, b, opts);
    a = b;
  }
}

function refineRun(field, pos, grad, nrm, from, to, { maxMove, eps, ao = null, aoRadii = null }) {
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
    let f0 = 0, nx = 0, ny = 0, nz = 0, slope = 1;
    for (let c = 0; c < 4; c++) {
      const k = K[c], f = field(x + k[0] * e, y + k[1] * e, z + k[2] * e);
      f0 += f * 0.25; nx += k[0] * f; ny += k[1] * f; nz += k[2] * f;
    }
    gl = Math.hypot(nx, ny, nz);
    if (gl > 1e-12) {
      nx /= gl; ny /= gl; nz /= gl;
      slope = gl / (4 * e);                            // |grad f|, below 1 where the field was scaled down
      step = Math.max(-maxMove, Math.min(maxMove, f0 / Math.max(slope, 0.5)));
      x -= nx * step; y -= ny * step; z -= nz * step;
    } else { nx = gx; ny = gy; nz = gz; }
    // never leave the neighbourhood of the cell (thin sheets have another surface close by)
    const mx = x - x0, my = y - y0, mz = z - z0, ml = Math.hypot(mx, my, mz);
    if (ml > maxMove) { const s = maxMove / ml; x = x0 + mx * s; y = y0 + my * s; z = z0 + mz * s; }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    nrm[v * 3] = nx; nrm[v * 3 + 1] = ny; nrm[v * 3 + 2] = nz;
    if (ao) {
      // openness of the field along the normal at several reaches: 1 in the open, 0 in a hollow
      for (let r = 0; r < aoRadii.length; r++) {
        const h = aoRadii[r], f = field(x + nx * h, y + ny * h, z + nz * h) / (h * Math.max(0.15, Math.min(1, slope)));
        ao[v * aoRadii.length + r] = f < 0 ? 0 : f > 1 ? 1 : f;
      }
    }
  }
}

/** Polygonise on one thread. */
export function polygonise(field, { bounds, cell, safety, slack, aoRadii = null }) {
  const grid = makeGrid(bounds, cell);
  const blocks = sampleBand(field, grid, rootsOf(grid), { safety, slack });
  const mesh = surfaceNets(grid, blocks);
  const nrm = new Float32Array(mesh.pos.length);
  const nv = mesh.pos.length / 3, ao = aoRadii ? new Float32Array(nv * aoRadii.length) : null;
  refineVertices(field, mesh.pos, mesh.grad, nrm, 0, nv, { maxMove: cell * 0.7, eps: cell * 0.45, ao, aoRadii });
  return { pos: mesh.pos, nrm, ao, idx: mesh.idx, dropped: mesh.dropped, evals: blocks.evals, blocks: blocks.size };
}

/** Signed volume (positive when triangles face outwards) and area, to check a mesh. */
export function measure(mesh) {
  const { pos, idx } = mesh;
  let vol = 0, area = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az;
    const vx = pos[c] - ax, vy = pos[c + 1] - ay, vz = pos[c + 2] - az;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    area += 0.5 * Math.hypot(cx, cy, cz);
    vol += (ax * cx + ay * cy + az * cz) / 6;
  }
  return { vol, area };
}
