/**
 * The sculpting volume: a signed distance field on a regular grid (negative inside the marble), with the
 * operations a statue is carved with.
 *
 * - `voxeliseSoup`: a triangle soup (the kit figure: closed parts that overlap, small cracks) to a signed field:
 *   the distance to the nearest triangle, the sign from the winding count along the six axis rays (majority),
 *   the inside distances repaired with a Euclidean distance transform so that buried walls leave no trace.
 * - `blur`, `upsampleFrom`: the armature is voxelised coarse, smoothed (which rounds the creases between its
 *   primitives and closes its cracks) and resampled into the fine volume.
 * - `Layer`: a box of the volume a shape is written into (spheres splatted along curves and over sheets, or an
 *   analytic distance function), then combined with the volume: smooth union, smooth subtraction, intersection.
 * - `displace`: add a function to the field near the surface (pleats, grooves, swellings).
 *
 * Only a band of `band` metres round the surface holds true distances; farther away the field is clamped.
 */

const BIG = 1e9;

export class Volume {
  /** @param {number[]} lo @param {number[]} hi bounds in metres @param {number} h voxel size @param {number} band */
  constructor(lo, hi, h, band) {
    this.h = h;
    this.band = band;
    this.x0 = lo[0];
    this.y0 = lo[1];
    this.z0 = lo[2];
    this.nx = Math.max(2, Math.round((hi[0] - lo[0]) / h) + 1);
    this.ny = Math.max(2, Math.round((hi[1] - lo[1]) / h) + 1);
    this.nz = Math.max(2, Math.round((hi[2] - lo[2]) / h) + 1);
    this.d = new Float32Array(this.nx * this.ny * this.nz).fill(band);
  }

  /** Trilinear sample (clamped to the grid). */
  sample(x, y, z) {
    const { nx, ny, nz, d, h } = this;
    let fx = (x - this.x0) / h, fy = (y - this.y0) / h, fz = (z - this.z0) / h;
    fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx;
    fy = fy < 0 ? 0 : fy > ny - 1.001 ? ny - 1.001 : fy;
    fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
    const i = fx | 0, j = fy | 0, k = fz | 0;
    const u = fx - i, v = fy - j, w = fz - k;
    const p = i + nx * (j + ny * k), sy = nx, sz = nx * ny;
    const a = d[p] + (d[p + 1] - d[p]) * u, b = d[p + sy] + (d[p + sy + 1] - d[p + sy]) * u;
    const c = d[p + sz] + (d[p + sz + 1] - d[p + sz]) * u, e = d[p + sz + sy] + (d[p + sz + sy + 1] - d[p + sz + sy]) * u;
    const ab = a + (b - a) * v, ce = c + (e - c) * v;
    return ab + (ce - ab) * w;
  }

  /** Gradient of the field by central differences of the trilinear sample; writes into `out`. */
  gradient(x, y, z, out, e) {
    e = e || this.h;
    out[0] = this.sample(x + e, y, z) - this.sample(x - e, y, z);
    out[1] = this.sample(x, y + e, z) - this.sample(x, y - e, z);
    out[2] = this.sample(x, y, z + e) - this.sample(x, y, z - e);
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
    return out;
  }

  /** Separable Gaussian blur of the field, `sigma` in metres. */
  blur(sigma) {
    const s = sigma / this.h;
    const r = Math.max(1, Math.ceil(s * 2.6));
    const ker = new Float32Array(2 * r + 1);
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += ker[i + r] = Math.exp((-i * i) / (2 * s * s));
    for (let i = 0; i < ker.length; i++) ker[i] /= sum;
    const { nx, ny, nz } = this;
    const pass = (n, stride, lines, lineStart) => {
      const tmp = new Float32Array(n);
      const d = this.d;
      for (let l = 0; l < lines; l++) {
        const base = lineStart(l);
        for (let i = 0; i < n; i++) tmp[i] = d[base + i * stride];
        for (let i = 0; i < n; i++) {
          let a = 0;
          for (let q = -r; q <= r; q++) {
            const t = i + q;
            a += ker[q + r] * tmp[t < 0 ? 0 : t >= n ? n - 1 : t];
          }
          d[base + i * stride] = a;
        }
      }
    };
    pass(nx, 1, ny * nz, (l) => l * nx);
    pass(ny, nx, nx * nz, (l) => (l % nx) + nx * ny * ((l / nx) | 0));
    pass(nz, nx * ny, nx * ny, (l) => l);
    return this;
  }

  /** Smooth the field in a ball round `c` (radius `r`, metres), full in its middle and nothing at its edge. */
  soften(c, r, rounds = 6) {
    const { nx, ny, nz, d, h } = this;
    const b = this.box(c.map((v) => v - r), c.map((v) => v + r));
    if (!b) return this;
    const sy = nx, sz = nx * ny;
    const i0 = Math.max(1, b[0]), i1 = Math.min(nx - 2, b[1]), j0 = Math.max(1, b[2]), j1 = Math.min(ny - 2, b[3]), k0 = Math.max(1, b[4]), k1 = Math.min(nz - 2, b[5]);
    const mx = i1 - i0 + 1, my = j1 - j0 + 1, mz = k1 - k0 + 1;
    if (mx < 1 || my < 1 || mz < 1) return this;
    const out = new Float32Array(mx * my * mz);
    const n = Math.max(1, Math.round((rounds * 0.0024 * 0.0024) / (h * h)));
    for (let q = 0; q < n; q++) {
      let o = 0;
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
        let p = i0 + nx * (j + ny * k);
        for (let i = i0; i <= i1; i++, p++, o++) {
          const dx = this.x0 + i * h - c[0], dy = this.y0 + j * h - c[1], dz = this.z0 + k * h - c[2];
          const t = 1 - (dx * dx + dy * dy + dz * dz) / (r * r);
          const w = t <= 0 ? 0 : Math.min(1, t * 2);
          out[o] = w ? d[p] + w * 0.8 * ((d[p - 1] + d[p + 1] + d[p - sy] + d[p + sy] + d[p - sz] + d[p + sz]) / 6 - d[p]) : d[p];
        }
      }
      o = 0;
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
        let p = i0 + nx * (j + ny * k);
        for (let i = i0; i <= i1; i++, p++, o++) d[p] = out[o];
      }
    }
    return this;
  }

  /** Fill this volume by sampling another (coarser) one. */
  upsampleFrom(src) {
    const { nx, ny, nz, d, h } = this;
    let p = 0;
    for (let k = 0; k < nz; k++) {
      const z = this.z0 + k * h;
      for (let j = 0; j < ny; j++) {
        const y = this.y0 + j * h;
        for (let i = 0; i < nx; i++, p++) {
          const v = src.sample(this.x0 + i * h, y, z);
          d[p] = v > this.band ? this.band : v < -this.band ? -this.band : v;
        }
      }
    }
    return this;
  }

  /** The voxel box `[i0, i1, j0, j1, k0, k1]` (inclusive) of a metric box, clipped; null when empty. */
  box(lo, hi) {
    const { h } = this;
    const i0 = Math.max(0, Math.floor((lo[0] - this.x0) / h)), i1 = Math.min(this.nx - 1, Math.ceil((hi[0] - this.x0) / h));
    const j0 = Math.max(0, Math.floor((lo[1] - this.y0) / h)), j1 = Math.min(this.ny - 1, Math.ceil((hi[1] - this.y0) / h));
    const k0 = Math.max(0, Math.floor((lo[2] - this.z0) / h)), k1 = Math.min(this.nz - 1, Math.ceil((hi[2] - this.z0) / h));
    if (i0 > i1 || j0 > j1 || k0 > k1) return null;
    return [i0, i1, j0, j1, k0, k1];
  }

  /**
   * Combine an analytic distance function with the volume inside a metric box.
   * @param {number[]} lo @param {number[]} hi @param {(x: number, y: number, z: number) => number} f
   * @param {'add'|'cut'|'keep'} mode add = union, cut = subtract `f`, keep = intersect with `f`
   * @param {number} k smoothing radius of the join, metres
   */
  csg(lo, hi, f, mode, k = 0) {
    const b = this.box(lo, hi);
    if (!b) return this;
    const { nx, ny, d, h, band } = this;
    const lim = band + k;
    // block by block: where the middle of a block is far outside the form, nothing in it changes
    const B = 8, far = B * h * 0.867 * 1.3 + lim, y0 = this.y0, x0 = this.x0, z0 = this.z0;
    for (let k0 = b[4]; k0 <= b[5]; k0 += B) for (let j0 = b[2]; j0 <= b[3]; j0 += B) for (let i0 = b[0]; i0 <= b[1]; i0 += B) {
      if (f(x0 + (i0 + 3.5) * h, y0 + (j0 + 3.5) * h, z0 + (k0 + 3.5) * h) > far) continue;
      const k1 = Math.min(b[5], k0 + B - 1), j1 = Math.min(b[3], j0 + B - 1), i1 = Math.min(b[1], i0 + B - 1);
      for (let kk = k0; kk <= k1; kk++) {
        const z = z0 + kk * h;
        for (let j = j0; j <= j1; j++) {
          const y = y0 + j * h;
          let p = i0 + nx * (j + ny * kk);
          for (let i = i0; i <= i1; i++, p++) {
            const a = d[p];
            if (mode === 'add' ? a < -lim : a > lim) continue;
            d[p] = combine(a, f(x0 + i * h, y, z), mode, k, band);
          }
        }
      }
    }
    return this;
  }

  /**
   * Add `f(x, y, z, d)` to the field where it is within the band of the surface (a displacement along the
   * normal: negative swells the marble, positive cuts into it).
   */
  displace(lo, hi, f, reach) {
    const b = this.box(lo, hi);
    if (!b) return this;
    const { nx, ny, d, h, band } = this;
    const lim = reach || band * 0.98;
    for (let kk = b[4]; kk <= b[5]; kk++) {
      const z = this.z0 + kk * h;
      for (let j = b[2]; j <= b[3]; j++) {
        const y = this.y0 + j * h;
        let p = b[0] + nx * (j + ny * kk);
        for (let i = b[0]; i <= b[1]; i++, p++) {
          const a = d[p];
          if (a > lim || a < -lim) continue;
          const v = a + f(this.x0 + i * h, y, z, a);
          d[p] = v > band ? band : v < -band ? -band : v;
        }
      }
    }
    return this;
  }

  /** A layer covering a metric box (grown by the band). */
  layer(lo, hi) {
    return new Layer(this, lo, hi);
  }

  /** Combine a layer into the volume. */
  merge(layer, mode, k = 0) {
    const { nx, ny, d, band } = this;
    const [i0, i1, j0, j1, k0, k1] = layer.b;
    const L = layer.d;
    let q = 0;
    for (let kk = k0; kk <= k1; kk++) {
      for (let j = j0; j <= j1; j++) {
        let p = i0 + nx * (j + ny * kk);
        for (let i = i0; i <= i1; i++, p++, q++) {
          const v = L[q];
          if (v >= layer.far && mode !== 'keep') continue;
          d[p] = combine(d[p], v, mode, k, band);
        }
      }
    }
    return this;
  }
}

function combine(a, v, mode, k, band) {
  let r;
  if (mode === 'add') {
    r = a < v ? a : v;
    if (k > 0) {
      const t = k - Math.abs(a - v);
      if (t > 0) r -= (t * t) / (4 * k);
    }
  } else if (mode === 'cut') {
    const nv = -v;
    r = a > nv ? a : nv;
    if (k > 0) {
      const t = k - Math.abs(a - nv);
      if (t > 0) r += (t * t) / (4 * k);
    }
  } else {
    r = a > v ? a : v;
    if (k > 0) {
      const t = k - Math.abs(a - v);
      if (t > 0) r += (t * t) / (4 * k);
    }
  }
  return r > band ? band : r < -band ? -band : r;
}

/** A box of a volume that shapes are written into before they are combined with it. */
export class Layer {
  constructor(vol, lo, hi) {
    this.vol = vol;
    const m = vol.band + vol.h;
    const b = vol.box([lo[0] - m, lo[1] - m, lo[2] - m], [hi[0] + m, hi[1] + m, hi[2] + m]) || [0, -1, 0, -1, 0, -1];
    this.b = b;
    this.nx = b[1] - b[0] + 1;
    this.ny = b[3] - b[2] + 1;
    this.nz = b[5] - b[4] + 1;
    this.far = vol.band * 4;
    this.d = new Float32Array(Math.max(0, this.nx * this.ny * this.nz)).fill(this.far);
  }

  /**
   * Splat spheres `[x, y, z, r, ...]`: the layer becomes the union of them with what it held.
   * @param {Float32Array|number[]} s @param {number} [reach] how far outside a sphere its distance is written
   */
  spheres(s, reach) {
    const v = this.vol, h = v.h, d = this.d, nx = this.nx, ny = this.ny;
    const [i0, i1, j0, j1, k0, k1] = this.b;
    if (i1 < i0) return this;
    const out = reach === undefined ? v.band : reach;
    for (let q = 0; q < s.length; q += 4) {
      const cx = s[q], cy = s[q + 1], cz = s[q + 2], r = s[q + 3];
      const R = r + out;
      const a0 = Math.max(i0, Math.ceil((cx - R - v.x0) / h)), a1 = Math.min(i1, Math.floor((cx + R - v.x0) / h));
      const b0 = Math.max(j0, Math.ceil((cy - R - v.y0) / h)), b1 = Math.min(j1, Math.floor((cy + R - v.y0) / h));
      const c0 = Math.max(k0, Math.ceil((cz - R - v.z0) / h)), c1 = Math.min(k1, Math.floor((cz + R - v.z0) / h));
      const R2 = R * R;
      for (let k = c0; k <= c1; k++) {
        const dz = v.z0 + k * h - cz, dz2 = dz * dz;
        for (let j = b0; j <= b1; j++) {
          const dy = v.y0 + j * h - cy, dyz = dy * dy + dz2;
          if (dyz > R2) continue;
          let p = a0 - i0 + nx * (j - j0 + ny * (k - k0));
          for (let i = a0; i <= a1; i++, p++) {
            const dx = v.x0 + i * h - cx;
            const q2 = dx * dx + dyz;
            if (q2 > R2) continue;
            const t = Math.sqrt(q2) - r;
            if (t < d[p]) d[p] = t;
          }
        }
      }
    }
    return this;
  }

  /** Union an analytic distance function into the layer. */
  fn(f) {
    const v = this.vol, h = v.h, d = this.d;
    const [i0, i1, j0, j1, k0, k1] = this.b;
    let p = 0;
    for (let k = k0; k <= k1; k++) {
      const z = v.z0 + k * h;
      for (let j = j0; j <= j1; j++) {
        const y = v.y0 + j * h;
        for (let i = i0; i <= i1; i++, p++) {
          const t = f(v.x0 + i * h, y, z);
          if (t < d[p]) d[p] = t;
        }
      }
    }
    return this;
  }

  /** Change the layer by `g(x, y, z, d) -> d` where it is near its surface. */
  map(g, reach) {
    const v = this.vol, h = v.h, d = this.d;
    const [i0, i1, j0, j1, k0, k1] = this.b;
    const lim = reach || v.band;
    let p = 0;
    for (let k = k0; k <= k1; k++) {
      const z = v.z0 + k * h;
      for (let j = j0; j <= j1; j++) {
        const y = v.y0 + j * h;
        for (let i = i0; i <= i1; i++, p++) {
          if (d[p] > lim || d[p] < -lim) continue;
          d[p] = g(v.x0 + i * h, y, z, d[p]);
        }
      }
    }
    return this;
  }
}

/* ------------------------------------------------------------------------------------------ voxelise */

/** Squared distance from point p to triangle abc (Ericson, Real-Time Collision Detection 5.1.5). */
function triDist2(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return apx * apx + apy * apy + apz * apz;
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return bpx * bpx + bpy * bpy + bpz * bpz;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    const qx = apx - abx * v, qy = apy - aby * v, qz = apz - abz * v;
    return qx * qx + qy * qy + qz * qz;
  }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return cpx * cpx + cpy * cpy + cpz * cpz;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    const qx = apx - acx * w, qy = apy - acy * w, qz = apz - acz * w;
    return qx * qx + qy * qy + qz * qz;
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    const qx = bpx - (cx - bx) * w, qy = bpy - (cy - by) * w, qz = bpz - (cz - bz) * w;
    return qx * qx + qy * qy + qz * qz;
  }
  const den = 1 / (va + vb + vc);
  const v = vb * den, w = vc * den;
  const qx = apx - abx * v - acx * w, qy = apy - aby * v - acy * w, qz = apz - abz * v - acz * w;
  return qx * qx + qy * qy + qz * qz;
}

/** One pass of the exact squared Euclidean distance transform along a line (Felzenszwalb and Huttenlocher). */
function edt1d(f, n, out, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -BIG;
  z[1] = BIG;
  for (let q = 1; q < n; q++) {
    let s;
    for (;;) {
      const p = v[k];
      s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p);
      if (s <= z[k] && k > 0) k--;
      else break;
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = BIG;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const p = v[k];
    out[q] = (q - p) * (q - p) + f[p];
  }
}

/**
 * Euclidean distance (in voxels) from every voxel to the nearest voxel where `mask` is set.
 * @param {Uint8Array} mask @returns {Float32Array}
 */
export function distanceTransform(mask, nx, ny, nz) {
  const INF = 1e12;
  const g = new Float32Array(nx * ny * nz);
  for (let i = 0; i < g.length; i++) g[i] = mask[i] ? 0 : INF;
  const m = Math.max(nx, ny, nz);
  const f = new Float64Array(m), out = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  const run = (n, stride, lines, start) => {
    for (let l = 0; l < lines; l++) {
      const base = start(l);
      for (let i = 0; i < n; i++) f[i] = g[base + i * stride];
      edt1d(f, n, out, v, z);
      for (let i = 0; i < n; i++) g[base + i * stride] = out[i];
    }
  };
  run(nx, 1, ny * nz, (l) => l * nx);
  run(ny, nx, nx * nz, (l) => (l % nx) + nx * ny * ((l / nx) | 0));
  run(nz, nx * ny, nx * ny, (l) => l);
  for (let i = 0; i < g.length; i++) g[i] = Math.sqrt(g[i]);
  return g;
}

/**
 * A triangle soup to a signed distance volume.
 * @param {Float32Array} pos @param {Uint32Array} idx @param {Float32Array|null} nrm vertex normals: a triangle
 *   wound against them is turned (the kit draws some parts mirrored)
 * @param {number[]} lo @param {number[]} hi @param {number} h @param {number} band
 * @param {number} [far] when given (> band), distances outside are carried on to `far` (to the nearest solid
 *   voxel, so only as fine as the grid): for offsetting the form by more than the band
 */
export function voxeliseSoup(pos, idx, nrm, lo, hi, h, band, far) {
  const vol = new Volume(lo, hi, h, band);
  const { nx, ny, nz } = vol;
  const n = nx * ny * nz;
  const u2 = new Float32Array(n).fill(band * band * 4);
  const nt = idx.length / 3;
  const flip = new Uint8Array(nt);
  // ---- unsigned distance near the triangles
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2], bx = pos[b], by = pos[b + 1], bz = pos[b + 2], cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
    if (nrm) {
      const fx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), fy = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), fz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const sx = nrm[a] + nrm[b] + nrm[c], sy = nrm[a + 1] + nrm[b + 1] + nrm[c + 1], sz = nrm[a + 2] + nrm[b + 2] + nrm[c + 2];
      if (fx * sx + fy * sy + fz * sz < 0) flip[t] = 1;
    }
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - band - vol.x0) / h)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) + band - vol.x0) / h));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - band - vol.y0) / h)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) + band - vol.y0) / h));
    const k0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - band - vol.z0) / h)), k1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) + band - vol.z0) / h));
    for (let k = k0; k <= k1; k++) {
      const z = vol.z0 + k * h;
      for (let j = j0; j <= j1; j++) {
        const y = vol.y0 + j * h;
        let p = i0 + nx * (j + ny * k);
        for (let i = i0; i <= i1; i++, p++) {
          const q = triDist2(vol.x0 + i * h, y, z, ax, ay, az, bx, by, bz, cx, cy, cz);
          if (q < u2[p]) u2[p] = q;
        }
      }
    }
  }
  // ---- the sign: winding counts along the axis rays, both ways, six votes
  const votes = new Uint8Array(n);
  const dims = [nx, ny, nz], org = [vol.x0, vol.y0, vol.z0], strides = [1, nx, nx * ny];
  for (let axis = 0; axis < 3; axis++) {
    const A = axis, B = (axis + 1) % 3, C = (axis + 2) % 3;
    const nb = dims[B], nc = dims[C], na = dims[A];
    const count = new Uint32Array(nb * nc + 1);
    // two passes: count, then fill
    let ts = null, ss = null, fill = null;
    for (let pass = 0; pass < 2; pass++) {
      if (pass === 1) {
        let acc = 0;
        for (let i = 0; i < nb * nc; i++) {
          const c = count[i];
          count[i] = acc;
          acc += c;
        }
        count[nb * nc] = acc;
        ts = new Float32Array(acc);
        ss = new Int8Array(acc);
        fill = count.slice(0, nb * nc);
      }
      for (let t = 0; t < nt; t++) {
        const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
        // jitter the columns a hair off the lattice so that a ray never runs along an edge
        const ab = (pos[a + B] - org[B]) / h - 1.37e-4, ac = (pos[a + C] - org[C]) / h - 2.11e-4;
        const bb = (pos[b + B] - org[B]) / h - 1.37e-4, bc = (pos[b + C] - org[C]) / h - 2.11e-4;
        const cb = (pos[c + B] - org[B]) / h - 1.37e-4, cc = (pos[c + C] - org[C]) / h - 2.11e-4;
        const area = (bb - ab) * (cc - ac) - (bc - ac) * (cb - ab);
        if (area === 0) continue;
        const sgn = (area > 0 ? 1 : -1) * (flip[t] ? -1 : 1);
        const inv = 1 / area;
        const q0 = Math.max(0, Math.ceil(Math.min(ab, bb, cb))), q1 = Math.min(nb - 1, Math.floor(Math.max(ab, bb, cb)));
        const r0 = Math.max(0, Math.ceil(Math.min(ac, bc, cc))), r1 = Math.min(nc - 1, Math.floor(Math.max(ac, bc, cc)));
        const za = pos[a + A], zb = pos[b + A], zc = pos[c + A];
        for (let r = r0; r <= r1; r++) {
          for (let q = q0; q <= q1; q++) {
            const w0 = ((bb - q) * (cc - r) - (bc - r) * (cb - q)) * inv;
            const w1 = ((cb - q) * (ac - r) - (cc - r) * (ab - q)) * inv;
            const w2 = 1 - w0 - w1;
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            const col = q + nb * r;
            if (pass === 0) count[col]++;
            else {
              const f = fill[col]++;
              ts[f] = (w0 * za + w1 * zb + w2 * zc - org[A]) / h;
              ss[f] = sgn;
            }
          }
        }
      }
    }
    // sweep each column
    for (let r = 0; r < nc; r++) {
      for (let q = 0; q < nb; q++) {
        const col = q + nb * r;
        const s0 = count[col], s1 = count[col + 1];
        if (s0 === s1) continue;
        // insertion sort by t
        for (let i = s0 + 1; i < s1; i++) {
          const tv = ts[i], sv = ss[i];
          let j = i - 1;
          while (j >= s0 && ts[j] > tv) {
            ts[j + 1] = ts[j];
            ss[j + 1] = ss[j];
            j--;
          }
          ts[j + 1] = tv;
          ss[j + 1] = sv;
        }
        let total = 0;
        for (let i = s0; i < s1; i++) total += ss[i];
        // a triangle whose normal points along +A is left behind when the ray leaves the solid
        let before = 0, i = s0;
        const base = q * strides[B] + r * strides[C];
        for (let a = 0; a < na; a++) {
          while (i < s1 && ts[i] < a) before += ss[i++];
          const ahead = total - before;
          const p = base + a * strides[A];
          if (ahead > 0) votes[p]++;
          if (-before > 0) votes[p]++;
        }
      }
    }
  }
  // ---- signed field; inside distances from the distance to the outside (buried walls leave no trace)
  const outside = new Uint8Array(n);
  for (let i = 0; i < n; i++) outside[i] = votes[i] >= 4 ? 0 : 1;
  const dOut = distanceTransform(outside, nx, ny, nz);
  const d = vol.d;
  for (let i = 0; i < n; i++) {
    const u = Math.sqrt(u2[i]);
    if (outside[i]) d[i] = Math.min(band, u);
    else d[i] = -Math.min(band, Math.max(u, (dOut[i] - 1) * h));
  }
  if (far > band) {
    for (let i = 0; i < n; i++) outside[i] = outside[i] ? 0 : 1;
    const dIn = distanceTransform(outside, nx, ny, nz);
    for (let i = 0; i < n; i++) if (d[i] >= band * 0.98) d[i] = Math.min(far, Math.max(d[i], (dIn[i] - 0.5) * h));
    vol.band = far;
  }
  return vol;
}
