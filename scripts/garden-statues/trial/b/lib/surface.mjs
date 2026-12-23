/**
 * From the volume to the meshes of a statue: the surface (surface nets: one vertex per cell the surface
 * crosses, quads across the crossed grid edges), normals from the gradient of the field, ambient shading by
 * rays marched through the field, simplification to the levels (meshopt), the baked files.
 */
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { distanceTransform } from './volume.mjs';

/**
 * The surface of the volume (its zero level) as an indexed triangle mesh.
 * @param {import('./volume.mjs').Volume} vol @returns {{pos: Float32Array, idx: Uint32Array}}
 */
export function surfaceNets(vol) {
  const { nx, ny, nz, d, h } = vol;
  let pos = new Float32Array(3 << 18), np = 0;
  let idx = new Uint32Array(3 << 19), ni = 0;
  let prev = new Int32Array(nx * ny).fill(-1), cur = new Int32Array(nx * ny).fill(-1);
  const sy = nx, sz = nx * ny;
  const quad = (a, b, c, e, flip) => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return;
    if (ni + 6 > idx.length) {
      const g = new Uint32Array(idx.length * 2);
      g.set(idx);
      idx = g;
    }
    if (flip) {
      const t = b;
      b = e;
      e = t;
    }
    // split along the shorter diagonal
    const d1 = (pos[a * 3] - pos[c * 3]) ** 2 + (pos[a * 3 + 1] - pos[c * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[c * 3 + 2]) ** 2;
    const d2 = (pos[b * 3] - pos[e * 3]) ** 2 + (pos[b * 3 + 1] - pos[e * 3 + 1]) ** 2 + (pos[b * 3 + 2] - pos[e * 3 + 2]) ** 2;
    if (d1 <= d2) {
      idx[ni++] = a; idx[ni++] = b; idx[ni++] = c;
      idx[ni++] = a; idx[ni++] = c; idx[ni++] = e;
    } else {
      idx[ni++] = a; idx[ni++] = b; idx[ni++] = e;
      idx[ni++] = b; idx[ni++] = c; idx[ni++] = e;
    }
  };
  for (let k = 0; k < nz - 1; k++) {
    cur.fill(-1);
    // the vertices of this slice of cells
    for (let j = 0; j < ny - 1; j++) {
      let p = nx * (j + ny * k);
      for (let i = 0; i < nx - 1; i++, p++) {
        const v0 = d[p], v1 = d[p + 1], v2 = d[p + sy], v3 = d[p + sy + 1], v4 = d[p + sz], v5 = d[p + sz + 1], v6 = d[p + sz + sy], v7 = d[p + sz + sy + 1];
        const neg = (v0 < 0) + (v1 < 0) + (v2 < 0) + (v3 < 0) + (v4 < 0) + (v5 < 0) + (v6 < 0) + (v7 < 0);
        if (neg === 0 || neg === 8) continue;
        let sx = 0, syy = 0, szz = 0, n = 0;
        // the twelve edges
        if ((v0 < 0) !== (v1 < 0)) { sx += v0 / (v0 - v1); n++; }
        if ((v2 < 0) !== (v3 < 0)) { sx += v2 / (v2 - v3); syy += 1; n++; }
        if ((v4 < 0) !== (v5 < 0)) { sx += v4 / (v4 - v5); szz += 1; n++; }
        if ((v6 < 0) !== (v7 < 0)) { sx += v6 / (v6 - v7); syy += 1; szz += 1; n++; }
        if ((v0 < 0) !== (v2 < 0)) { syy += v0 / (v0 - v2); n++; }
        if ((v1 < 0) !== (v3 < 0)) { syy += v1 / (v1 - v3); sx += 1; n++; }
        if ((v4 < 0) !== (v6 < 0)) { syy += v4 / (v4 - v6); szz += 1; n++; }
        if ((v5 < 0) !== (v7 < 0)) { syy += v5 / (v5 - v7); sx += 1; szz += 1; n++; }
        if ((v0 < 0) !== (v4 < 0)) { szz += v0 / (v0 - v4); n++; }
        if ((v1 < 0) !== (v5 < 0)) { szz += v1 / (v1 - v5); sx += 1; n++; }
        if ((v2 < 0) !== (v6 < 0)) { szz += v2 / (v2 - v6); syy += 1; n++; }
        if ((v3 < 0) !== (v7 < 0)) { szz += v3 / (v3 - v7); sx += 1; syy += 1; n++; }
        if (np * 3 + 3 > pos.length) {
          const g = new Float32Array(pos.length * 2);
          g.set(pos);
          pos = g;
        }
        pos[np * 3] = vol.x0 + (i + sx / n) * h;
        pos[np * 3 + 1] = vol.y0 + (j + syy / n) * h;
        pos[np * 3 + 2] = vol.z0 + (k + szz / n) * h;
        cur[i + nx * j] = np++;
      }
    }
    // the quads across the crossed edges
    for (let j = 0; j < ny - 1; j++) {
      let p = nx * (j + ny * k);
      for (let i = 0; i < nx - 1; i++, p++) {
        const a = d[p] < 0;
        const c = i + nx * j;
        // the edge along x in the grid plane k: cells (i, j-1..j, k-1..k)
        if (k > 0 && j > 0 && a !== (d[p + 1] < 0)) quad(prev[c - nx], prev[c], cur[c], cur[c - nx], !a);
        // the edge along y: cells (i-1..i, j, k-1..k)
        if (k > 0 && i > 0 && a !== (d[p + sy] < 0)) quad(prev[c - 1], cur[c - 1], cur[c], prev[c], !a);
        // the edge along z: cells (i-1..i, j-1..j, k)
        if (i > 0 && j > 0 && a !== (d[p + sz] < 0)) quad(cur[c - 1 - nx], cur[c - nx], cur[c], cur[c - 1], !a);
      }
    }
    const t = prev;
    prev = cur;
    cur = t;
  }
  return { pos: pos.slice(0, np * 3), idx: idx.slice(0, ni) };
}

/** Move the vertices onto the zero level along the gradient and take their normals from it. */
export function settle(vol, mesh, steps = 1) {
  const n = mesh.pos.length / 3;
  const nrm = new Float32Array(n * 3);
  const g = [0, 0, 0];
  const p = mesh.pos;
  for (let i = 0; i < n; i++) {
    for (let s = 0; s < steps; s++) {
      vol.gradient(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], g);
      const v = vol.sample(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      const m = Math.max(-vol.h * 0.5, Math.min(vol.h * 0.5, v));
      p[i * 3] -= g[0] * m;
      p[i * 3 + 1] -= g[1] * m;
      p[i * 3 + 2] -= g[2] * m;
    }
    vol.gradient(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], g, vol.h * 1.0);
    nrm[i * 3] = g[0];
    nrm[i * 3 + 1] = g[1];
    nrm[i * 3 + 2] = g[2];
  }
  mesh.nrm = nrm;
  return mesh;
}

/** Laplacian smoothing of the vertices with a weight per vertex (0 = keep), then nothing else changes. */
export function relax(mesh, weight, rounds = 1) {
  const n = mesh.pos.length / 3;
  const p = mesh.pos, idx = mesh.idx;
  const acc = new Float32Array(n * 3), cnt = new Uint16Array(n);
  for (let r = 0; r < rounds; r++) {
    acc.fill(0);
    cnt.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = idx[t + e], b = idx[t + ((e + 1) % 3)];
        acc[a * 3] += p[b * 3]; acc[a * 3 + 1] += p[b * 3 + 1]; acc[a * 3 + 2] += p[b * 3 + 2];
        cnt[a]++;
      }
    }
    for (let i = 0; i < n; i++) {
      if (!cnt[i]) continue;
      const w = typeof weight === 'number' ? weight : weight[i];
      if (w <= 0) continue;
      p[i * 3] += (acc[i * 3] / cnt[i] - p[i * 3]) * w;
      p[i * 3 + 1] += (acc[i * 3 + 1] / cnt[i] - p[i * 3 + 1]) * w;
      p[i * 3 + 2] += (acc[i * 3 + 2] / cnt[i] - p[i * 3 + 2]) * w;
    }
  }
  return mesh;
}

/**
 * A coarse true distance field of the volume (both sides, metres) for long rays: the fine field is only a band.
 * @returns {{sample: (x: number, y: number, z: number) => number, h: number}}
 */
export function coarseDistance(vol, step = 3) {
  const nx = Math.ceil(vol.nx / step), ny = Math.ceil(vol.ny / step), nz = Math.ceil(vol.nz / step);
  const inside = new Uint8Array(nx * ny * nz), outside = new Uint8Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = vol.d[Math.min(vol.nx - 1, i * step) + vol.nx * (Math.min(vol.ny - 1, j * step) + vol.ny * Math.min(vol.nz - 1, k * step))];
    const q = i + nx * (j + ny * k);
    if (v < 0) inside[q] = 1;
    else outside[q] = 1;
  }
  const dIn = distanceTransform(inside, nx, ny, nz);
  const h = vol.h * step;
  const { x0, y0, z0 } = vol;
  return {
    h,
    /** Distance to the marble from outside it (0 inside), nearest voxel, metres. */
    sample(x, y, z) {
      let i = Math.round((x - x0) / h), j = Math.round((y - y0) / h), k = Math.round((z - z0) / h);
      // outside the grid there is nothing: report the distance to it plus what the border says
      let extra = 0;
      if (i < 0) { extra += -i; i = 0; } else if (i >= nx) { extra += i - nx + 1; i = nx - 1; }
      if (j < 0) { extra += -j; j = 0; } else if (j >= ny) { extra += j - ny + 1; j = ny - 1; }
      if (k < 0) { extra += -k; k = 0; } else if (k >= nz) { extra += k - nz + 1; k = nz - 1; }
      return (dIn[i + nx * (j + ny * k)] + extra) * h;
    },
  };
}

/** A fixed set of cosine-weighted directions on the upper hemisphere (z up), `n` of them. */
function hemisphere(n) {
  const out = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const r = Math.sqrt(u), a = i * golden;
    out.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]);
  }
  return out;
}

/**
 * Ambient shading per vertex: the share of the sky a point of the surface sees, by rays marched through the
 * field (fine near the surface, the coarse distance field beyond the band).
 * @param {import('./volume.mjs').Volume} vol @param {ReturnType<typeof coarseDistance>} far
 * @param {{pos: Float32Array, nrm: Float32Array}} mesh
 * @param {{rays?: number, reach?: number, ground?: number}} o `reach` metres; `ground`: the height of a floor
 *   that also shades (the slab stands on the pedestal)
 * @returns {Float32Array} 0 (buried) .. 1 (open) per vertex
 */
export function ambient(vol, far, mesh, o = {}) {
  const rays = o.rays || 24, reach = o.reach || 0.3;
  const dirs = hemisphere(rays);
  const n = mesh.pos.length / 3;
  const out = new Float32Array(n);
  const h = vol.h, band = vol.band;
  for (let v = 0; v < n; v++) {
    const px = mesh.pos[v * 3], py = mesh.pos[v * 3 + 1], pz = mesh.pos[v * 3 + 2];
    const nx = mesh.nrm[v * 3], ny = mesh.nrm[v * 3 + 1], nz = mesh.nrm[v * 3 + 2];
    // a frame round the normal, turned by a per-vertex angle (a hash of the position) to hide the pattern
    let tx, ty, tz;
    if (Math.abs(ny) < 0.9) { tx = nz; ty = 0; tz = -nx; } else { tx = 0; ty = -nz; tz = ny; }
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    const hash = Math.sin(px * 12989.8 + py * 78233.1 + pz * 37719.7) * 43758.5453;
    const ang = (hash - Math.floor(hash)) * 6.2831853;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    let occ = 0;
    for (let r = 0; r < rays; r++) {
      const dl = dirs[r];
      const lx = dl[0] * ca - dl[1] * sa, ly = dl[0] * sa + dl[1] * ca, lz = dl[2];
      const dx = tx * lx + bx * ly + nx * lz, dy = ty * lx + by * ly + ny * lz, dz = tz * lx + bz * ly + nz * lz;
      let t = h * 1.6;
      let hit = 0;
      for (let s = 0; s < 64 && t < reach; s++) {
        const x = px + dx * t, y = py + dy * t, z = pz + dz * t;
        const f = vol.sample(x, y, z);
        if (f < 0) {
          hit = 1 - (t / reach) * (t / reach);
          break;
        }
        const c = far.sample(x, y, z) - far.h * 1.8;
        t += Math.max(f < band * 0.95 ? f * 0.9 : band * 0.9, c, h * 0.6);
      }
      occ += hit;
    }
    out[v] = 1 - occ / rays;
  }
  return out;
}

/** Blur a per-vertex value over the mesh (a few rounds of neighbour averaging). */
export function smoothScalar(mesh, a, rounds = 1, w = 0.5) {
  const n = a.length, idx = mesh.idx;
  const acc = new Float32Array(n), cnt = new Uint16Array(n);
  for (let r = 0; r < rounds; r++) {
    acc.fill(0);
    cnt.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const i = idx[t + e], j = idx[t + ((e + 1) % 3)];
        acc[i] += a[j];
        cnt[i]++;
      }
    }
    for (let i = 0; i < n; i++) if (cnt[i]) a[i] += (acc[i] / cnt[i] - a[i]) * w;
  }
  return a;
}

/**
 * Simplify a mesh to about `target` triangles (meshopt, attribute-aware: the normals keep small changes of
 * curvature). `lock` marks vertices that must stay; `weightOf` is unused room for per-region error.
 * @returns {Promise<{pos: Float32Array, nrm: Float32Array, idx: Uint32Array, remap: Uint32Array}>}
 */
export async function simplify(mesh, target, o = {}) {
  await MeshoptSimplifier.ready;
  const w = o.normalWeight ?? 0.003;
  const n = mesh.pos.length / 3;
  let attr = mesh.nrm, dim = 3, weights = [w, w, w];
  if (mesh.extra) {
    // a scalar per vertex (the baked shade) that the collapses should keep too
    dim = 4;
    attr = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      attr[i * 4] = mesh.nrm[i * 3];
      attr[i * 4 + 1] = mesh.nrm[i * 3 + 1];
      attr[i * 4 + 2] = mesh.nrm[i * 3 + 2];
      attr[i * 4 + 3] = mesh.extra[i];
    }
    weights = [w, w, w, o.extraWeight ?? 0.006];
  }
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(mesh.idx, mesh.pos, 3, attr, dim, weights, o.lock || null, Math.floor(target) * 3, 1);
  const [remap, count] = MeshoptSimplifier.compactMesh(indices);
  const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3);
  const src = new Uint32Array(count);
  for (let i = 0; i < remap.length; i++) {
    if (remap[i] >= count) continue;
    src[remap[i]] = i;
    for (let k = 0; k < 3; k++) {
      pos[remap[i] * 3 + k] = mesh.pos[i * 3 + k];
      nrm[remap[i] * 3 + k] = mesh.nrm[i * 3 + k];
    }
  }
  return { pos, nrm, idx: new Uint32Array(indices), src };
}

/** Scale positions before a simplification so that a region gets more (s > 1) or fewer triangles: not used. */
export function trianglesOf(mesh) {
  return mesh.idx.length / 3;
}

/**
 * Keep the largest connected piece of a mesh: the statue is one solid, and the closed pockets inside it (between
 * an arm and a sleeve, under a fold) would only spend triangles nobody sees.
 * @returns {{pos: Float32Array, nrm?: Float32Array, idx: Uint32Array, dropped: number}}
 */
export function largestComponent(mesh) {
  const n = mesh.pos.length / 3, idx = mesh.idx;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  for (let t = 0; t < idx.length; t += 3) {
    const a = find(idx[t]), b = find(idx[t + 1]), c = find(idx[t + 2]);
    if (a !== b) parent[b] = a;
    if (a !== c) parent[find(c)] = a;
  }
  const count = new Uint32Array(n);
  for (let i = 0; i < n; i++) count[find(i)]++;
  let best = 0;
  for (let i = 1; i < n; i++) if (count[i] > count[best]) best = i;
  const map = new Int32Array(n).fill(-1);
  let m = 0;
  for (let i = 0; i < n; i++) if (find(i) === best) map[i] = m++;
  const pos = new Float32Array(m * 3), nrm = mesh.nrm ? new Float32Array(m * 3) : undefined;
  for (let i = 0; i < n; i++) {
    const j = map[i];
    if (j < 0) continue;
    for (let k = 0; k < 3; k++) {
      pos[j * 3 + k] = mesh.pos[i * 3 + k];
      if (nrm) nrm[j * 3 + k] = mesh.nrm[i * 3 + k];
    }
  }
  const out = [];
  for (let t = 0; t < idx.length; t += 3) if (map[idx[t]] >= 0) out.push(map[idx[t]], map[idx[t + 1]], map[idx[t + 2]]);
  return { pos, nrm, idx: new Uint32Array(out), dropped: n - m };
}
