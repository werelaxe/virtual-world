/**
 * Clay: a piece of a statue worked on its own before it joins the block. A piece is a signed field on the lattice
 * of the statue's volume, but unlike the volume it keeps its distances far out, so that it can be built up and cut
 * by centimetres:
 *
 * - its mass: lofts through measured silhouettes (`loft`), bodies, any distance function;
 * - strokes: the sculptor's tool drawn over the surface from a chosen side (`strokes`): a line of points
 *   `[u, v, width, height]` in the plane of that view falls on the clay where the eye sees it, and raises a fold,
 *   sinks a valley or lays one edge of cloth over another;
 * - the outline: `trim` cuts the piece along a line seen from a side; `hollow` leaves only a skin of cloth under a
 *   free edge, with the shape of its folds on the inside too;
 * - `merge` puts it into the volume.
 *
 * Because every garment is its own piece with its own outline, cloth lies over cloth, and edges are real edges.
 */
import { curve, walk, clamp } from './forms.mjs';

/** The axes of a view: from azimuth `az` (0 in front, 90 at her left), `el` above the level; degrees. */
export function viewAxes(az, el = 0) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const f = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  const r = [Math.cos(a), 0, -Math.sin(a)];
  const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  return { f, r, u };
}

/** The cross-sections of strokes: height by the distance from the line, 0 at the line .. 1 at the width. */
export const PROFILE = {
  /** a round fold */
  round: (t) => { const q = 1 - t * t; return q * q; },
  /** a broad swelling with a flat top */
  broad: (t) => { const q = 1 - t * t * t; return q * q; },
  /** a sharp line with soft shoulders: a valley between folds (h < 0) or a pinched crest (h > 0) */
  sharp: (t) => { const q = 1 - t; return q * q; },
  /** a tent: straighter flanks */
  tent: (t) => Math.pow(1 - t, 1.35),
};

export class Clay {
  /** @param {import('./volume.mjs').Volume} vol @param {number[]} lo @param {number[]} hi metres */
  constructor(vol, lo, hi) {
    this.vol = vol;
    this.h = vol.h;
    /** how freely the strokes wander, 0..1 (cloth: about 1; skin and features: 0) */
    this.loose = 0;
    this.b = vol.box(lo, hi);
    if (!this.b) {
      this.empty = true;
      this.b = [0, -1, 0, -1, 0, -1];
    }
    const b = this.b;
    this.nx = b[1] - b[0] + 1;
    this.ny = b[3] - b[2] + 1;
    this.nz = b[5] - b[4] + 1;
    this.x0 = vol.x0 + b[0] * vol.h;
    this.y0 = vol.y0 + b[2] * vol.h;
    this.z0 = vol.z0 + b[4] * vol.h;
    this.d = new Float32Array(Math.max(0, this.nx * this.ny * this.nz)).fill(1);
  }

  /** Go over the voxels level by level: `row(y)` returns `(x, z, d) => d`. */
  each(row) {
    const { nx, ny, nz, d, h } = this;
    for (let j = 0; j < ny; j++) {
      const f = row(this.y0 + j * h);
      if (!f) continue;
      for (let k = 0; k < nz; k++) {
        const z = this.z0 + k * h;
        let p = nx * (j + ny * k);
        for (let i = 0; i < nx; i++, p++) d[p] = f(this.x0 + i * h, z, d[p]);
      }
    }
    return this;
  }

  /** Union a form in: `row(y) => (x, z) => distance` (a loft), joined with radius `k`. */
  add(row, k = 0) {
    return this.each((y) => {
      const f = row(y);
      if (!f) return null;
      return (x, z, a) => {
        const v = f(x, z);
        const t = k - Math.abs(a - v);
        return (a < v ? a : v) - (t > 0 ? (t * t) / (4 * k) : 0);
      };
    });
  }

  /**
   * Union a distance function `(x, y, z) => d` in. Blocks whose corners are all well away from its surface are filled
   * between the corners (the far field only steers the joins); the rest is evaluated point by point.
   */
  addFn(f, k = 0) {
    const { nx, ny, nz, d, h } = this, B = 8;
    const cx = Math.floor((nx - 1) / B) + 2, cy = Math.floor((ny - 1) / B) + 2, cz = Math.floor((nz - 1) / B) + 2;
    const C = new Float32Array(cx * cy * cz), far = B * h * 1.74 * 1.15 + 0.012;
    for (let q = 0, c = 0; c < cz; c++) for (let b = 0; b < cy; b++) for (let a = 0; a < cx; a++, q++) C[q] = f(this.x0 + a * B * h, this.y0 + b * B * h, this.z0 + c * B * h);
    for (let c = 0; c < cz - 1; c++) for (let b = 0; b < cy - 1; b++) for (let a = 0; a < cx - 1; a++) {
      const q = a + cx * (b + cy * c), v = [C[q], C[q + 1], C[q + cx], C[q + cx + 1], C[q + cx * cy], C[q + cx * cy + 1], C[q + cx * cy + cx], C[q + cx * cy + cx + 1]];
      const lo = Math.min(...v), coarse = lo > far && lo < 0.9 && Math.max(...v) < 0.9;
      const i0 = a * B, j0 = b * B, k0 = c * B, i1 = Math.min(nx, i0 + B), j1 = Math.min(ny, j0 + B), k1 = Math.min(nz, k0 + B);
      for (let kk = k0; kk < k1; kk++) for (let j = j0; j < j1; j++) {
        let p = i0 + nx * (j + ny * kk);
        const t = (j - j0) / B, w = (kk - k0) / B;
        const e0 = (v[0] * (1 - t) + v[2] * t) * (1 - w) + (v[4] * (1 - t) + v[6] * t) * w, e1 = (v[1] * (1 - t) + v[3] * t) * (1 - w) + (v[5] * (1 - t) + v[7] * t) * w;
        for (let i = i0; i < i1; i++, p++) {
          const n = coarse ? e0 + ((e1 - e0) * (i - i0)) / B : f(this.x0 + i * h, this.y0 + j * h, this.z0 + kk * h), o = d[p];
          const g = k - Math.abs(o - n);
          d[p] = (o < n ? o : n) - (g > 0 ? (g * g) / (4 * k) : 0);
        }
      }
    }
    return this;
  }

  /** Keep only what is inside `f` as well (or cut `f` away with `cutFn`). */
  keepFn(f, k = 0) {
    return this.each((y) => (x, z, a) => {
      const v = f(x, y, z);
      const t = k - Math.abs(a - v);
      return (a > v ? a : v) + (t > 0 ? (t * t) / (4 * k) : 0);
    });
  }

  cutFn(f, k = 0) {
    return this.keepFn((x, y, z) => -f(x, y, z), k);
  }

  /** Trilinear sample; far outside the box it returns 1. */
  sample(x, y, z) {
    const { nx, ny, nz, d, h } = this;
    const fx = (x - this.x0) / h, fy = (y - this.y0) / h, fz = (z - this.z0) / h;
    if (this.empty || fx < 0 || fy < 0 || fz < 0 || fx > nx - 1.001 || fy > ny - 1.001 || fz > nz - 1.001) return 1;
    const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k;
    const p = i + nx * (j + ny * k), sy = nx, sz = nx * ny;
    const a = d[p] + (d[p + 1] - d[p]) * u, b = d[p + sy] + (d[p + sy + 1] - d[p + sy]) * u;
    const c = d[p + sz] + (d[p + sz + 1] - d[p + sz]) * u, e = d[p + sz + sy] + (d[p + sz + sy + 1] - d[p + sz + sy]) * u;
    const ab = a + (b - a) * v, ce = c + (e - c) * v;
    return ab + (ce - ab) * w;
  }

  /** Where the eye looking from a view through `(u, v)` meets the clay: the depth along the view, or null. */
  cast(V, u, v, from = 0.45, to = -0.45) {
    const step = Math.max(this.h, 0.0025);
    const at = (w) => this.sample(V.r[0] * u + V.u[0] * v + V.f[0] * w, V.r[1] * u + V.u[1] * v + V.f[1] * w, V.r[2] * u + V.u[2] * v + V.f[2] * w);
    let prev = 1;
    for (let w = from; w > to; w -= step) {
      const d = at(w);
      if (d <= 0) return w + (step * -d) / (prev - d || 1);
      prev = d;
    }
    return null;
  }

  /**
   * Draw strokes. Each: `{ az, el, pts, p, k }`: `pts` = `[u, v, width, height]` in the plane of the view (`u` to
   * the viewer's right, `v` up; from the front that is x and y), smooth through the points; `p` a profile name, or
   * `'lap'`: the side to the left of the line (as drawn) rises, the right side sinks by the same height, a step of
   * cloth over cloth. Or `pts3` = `[x, y, z, width, height]` in space. Later strokes fall on the work of the
   * earlier ones.
   */
  strokes(list) {
    if (this.empty) return this;
    for (const s of list) this.stroke(s);
    return this;
  }

  stroke(s) {
    const { nx, ny, nz, d, h } = this;
    const V = viewAxes(s.az || 0, s.el || 0);
    let line;
    if (s.pts3) line = walk(curve(s.pts3), 0.005, 24).map((p) => [p[0], p[1], p[2], p[3], p[4]]);
    else {
      const w = walk(curve(s.pts.map((p) => [p[0], p[1], 0, p[2], p[3]])), 0.005, 24);
      // no fold of cloth keeps its line and its strength: each wanders a little, swells and thins (the hand of the carver)
      if (!s.raw && this.loose) {
        const seed = Math.round(1e4 * (Math.abs(s.pts[0][0]) + 3 * Math.abs(s.pts[0][1]) + 7 * Math.abs(s.pts[s.pts.length - 1][0]))) % 9973;
        const n = (i, f, q) => noise3(i * 0.005 * f, seed * 0.37 + q * 5.3, q * 2.1, 17);
        w.forEach((p, i) => {
          const a = w[Math.max(0, i - 1)], b = w[Math.min(w.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const o = n(i, 4.6, 1) * p[3] * 0.5 * this.loose;
          p.o = [(-(b[1] - a[1]) / l) * o, ((b[0] - a[0]) / l) * o];
          p[3] *= 1 + 0.32 * this.loose * n(i, 5, 2);
          p[4] *= 1 + 0.5 * this.loose * n(i, 6, 3);
        });
        w.forEach((p) => { p[0] += p.o[0]; p[1] += p.o[1]; });
      }
      const depth = w.map((p) => this.cast(V, p[0], p[1]));
      // where the line runs off the clay it goes on at the depth it had
      let last = null;
      for (let i = 0; i < depth.length; i++) if (depth[i] !== null) { last = depth[i]; break; }
      if (last === null) return this;
      for (let i = 0; i < depth.length; i++) { if (depth[i] === null) depth[i] = last; else last = depth[i]; }
      for (let r = 0; r < (s.soft ?? 3); r++) {
        const c = depth.slice();
        for (let i = 1; i + 1 < c.length; i++) depth[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4;
      }
      line = w.map((p, i) => [0, 1, 2].map((q) => V.r[q] * p[0] + V.u[q] * p[1] + V.f[q] * depth[i]).concat([p[3], p[4]]));
      // a stroke comes out of the surface and dies in it, unless it is `raw` or runs down to the ground
      if (!s.raw) {
        const L = [0];
        for (let i = 1; i < w.length; i++) L.push(L[i - 1] + Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]));
        const T = L[L.length - 1], f = Math.min(0.045, T * 0.3), g = (t) => { const q = clamp(t / (f || 1)); return q * q * (3 - 2 * q); };
        const e0 = w[0][1] > 0.13, e1 = w[w.length - 1][1] > 0.13;
        line.forEach((p, i) => { p[4] *= (e0 ? g(L[i]) : 1) * (e1 ? g(T - L[i]) : 1); });
      }
    }
    const prof = PROFILE[s.p] || PROFILE.round;
    const lap = s.p === 'lap';
    // the box of the stroke in voxels
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of line) for (let q = 0; q < 3; q++) {
      lo[q] = Math.min(lo[q], p[q] - p[3]);
      hi[q] = Math.max(hi[q], p[q] + p[3]);
    }
    const org = [this.x0, this.y0, this.z0], dim = [nx, ny, nz];
    lo = lo.map((v, q) => Math.max(0, Math.floor((v - org[q]) / h)));
    hi = hi.map((v, q) => Math.min(dim[q] - 1, Math.ceil((v - org[q]) / h)));
    const bx = hi[0] - lo[0] + 1, by = hi[1] - lo[1] + 1, bz = hi[2] - lo[2] + 1;
    if (bx <= 0 || by <= 0 || bz <= 0) return this;
    const T = new Float32Array(bx * by * bz).fill(1), A = new Float32Array(bx * by * bz), side = lap ? new Int8Array(bx * by * bz) : null;
    for (let i = 0; i + 1 < line.length || i === 0; i++) {
      const a = line[i], b = line[i + 1] || a;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], l2 = ux * ux + uy * uy + uz * uz || 1e-12;
      const R = Math.max(a[3], b[3]);
      const i0 = Math.max(lo[0], Math.ceil((Math.min(a[0], b[0]) - R - org[0]) / h)), i1 = Math.min(hi[0], Math.floor((Math.max(a[0], b[0]) + R - org[0]) / h));
      const j0 = Math.max(lo[1], Math.ceil((Math.min(a[1], b[1]) - R - org[1]) / h)), j1 = Math.min(hi[1], Math.floor((Math.max(a[1], b[1]) + R - org[1]) / h));
      const k0 = Math.max(lo[2], Math.ceil((Math.min(a[2], b[2]) - R - org[2]) / h)), k1 = Math.min(hi[2], Math.floor((Math.max(a[2], b[2]) + R - org[2]) / h));
      // the right-hand side of the line as the eye sees it
      const sx = uy * V.f[2] - uz * V.f[1], sy = uz * V.f[0] - ux * V.f[2], sz = ux * V.f[1] - uy * V.f[0];
      for (let k = k0; k <= k1; k++) {
        const pz = org[2] + k * h - a[2];
        for (let j = j0; j <= j1; j++) {
          const py = org[1] + j * h - a[1];
          let q = i0 - lo[0] + bx * (j - lo[1] + by * (k - lo[2]));
          for (let ii = i0; ii <= i1; ii++, q++) {
            const px = org[0] + ii * h - a[0];
            let t = (px * ux + py * uy + pz * uz) / l2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const w = a[3] + (b[3] - a[3]) * t;
            if (w <= 0) continue;
            const ex = px - ux * t, ey = py - uy * t, ez = pz - uz * t;
            const r = Math.sqrt(ex * ex + ey * ey + ez * ez) / w;
            if (r < T[q]) {
              T[q] = r;
              A[q] = a[4] + (b[4] - a[4]) * t;
              if (lap) side[q] = ex * sx + ey * sy + ez * sz > 0 ? 1 : -1;
            }
          }
        }
      }
    }
    let q = 0;
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) {
      let p = lo[0] + nx * (j + ny * k);
      for (let i = lo[0]; i <= hi[0]; i++, p++, q++) {
        const t = T[q];
        if (t >= 1) continue;
        if (lap) {
          const e = (1 - t) * (1 - t) * Math.min(1, t * 9);
          d[p] += side[q] * A[q] * e;
        } else d[p] -= A[q] * prof(t);
      }
    }
    return this;
  }

  /**
   * Cut the piece along an outline seen from a side: `poly` = a closed line of `[u, v]` (straight between points
   * when `line: true`); what lies outside it goes. `k` rounds the cut edge.
   */
  trim({ az = 0, el = 0, poly, k = 0.003, line = false, inside = true }) {
    if (this.empty) return this;
    const V = viewAxes(az, el);
    const pts = line ? poly : walk(curve(poly.map((p) => [p[0], p[1], 0]), true), 0.006, 24).map((p) => [p[0], p[1]]);
    const D = outline(pts, Math.max(this.h, 0.0015));
    const sg = inside ? 1 : -1;
    return this.each((y) => (x, z, a) => {
      if (a > 0.06) return a;
      const v = sg * D(V.r[0] * x + V.r[1] * y + V.r[2] * z, V.u[0] * x + V.u[1] * y + V.u[2] * z);
      const t = k - Math.abs(a - v);
      return (a > v ? a : v) + (t > 0 ? (t * t) / (4 * k) : 0);
    });
  }

  /** Leave a skin of thickness `t` where `mask(x, y, z)` is 1 (0 keeps it solid); call it before `trim`. */
  hollow(t, mask) {
    return this.each((y) => (x, z, a) => {
      if (a > 0.02) return a;
      const m = mask(x, y, z);
      if (m <= 0) return a;
      const v = -(a + t) - 0.12 * (1 - m);
      return a > v ? a : v;
    });
  }

  /** Displace the surface by a function (metres outwards). */
  swell(f) {
    return this.each((y) => (x, z, a) => (a > 0.06 || a < -0.03 ? a : a - f(x, y, z) * (a > 0.03 ? (0.06 - a) / 0.03 : 1)));
  }

  /** Blur the field a little (rounds what the strokes left sharp); `sigma` metres. */
  soften(sigma, rounds = 1) {
    const { nx, ny, nz, d } = this;
    const w = Math.min(0.32, (sigma * sigma) / (2 * this.h * this.h) / rounds);
    if (w <= 0.001) return this;
    for (let r = 0; r < rounds; r++) {
      for (const [n, st, m, s2, l, s3] of [[nx, 1, ny, nx, nz, nx * ny], [ny, nx, nx, 1, nz, nx * ny], [nz, nx * ny, nx, 1, ny, nx]]) {
        for (let b = 0; b < l; b++) for (let a = 0; a < m; a++) {
          let p = a * s2 + b * s3, prev = d[p];
          for (let i = 0; i + 1 < n; i++, p += st) {
            const c = d[p];
            d[p] = c + w * (prev + d[p + st] - 2 * c);
            prev = c;
          }
        }
      }
    }
    return this;
  }

  /** Put the piece into the volume. The field is divided by its slope first, so that it is a distance again. */
  merge(mode = 'add', k = 0.002) {
    if (this.empty) return this;
    const { vol, nx, ny, nz, d, h } = this;
    const V = vol.d, band = vol.band, lim = band + k + 0.004;
    const sy = nx, sz = nx * ny;
    for (let kk = 0; kk < nz; kk++) for (let j = 0; j < ny; j++) {
      let q = nx * (j + ny * kk);
      let p = this.b[0] + vol.nx * (this.b[2] + j + vol.ny * (this.b[4] + kk));
      for (let i = 0; i < nx; i++, p++, q++) {
        let v = d[q];
        if (v !== v) throw new Error(`clay: not a number at ${this.x0 + i * h} ${this.y0 + j * h} ${this.z0 + kk * h}`);
        if (v > lim * 3) continue;
        // true lengths near the surface only: farther off the field of a trimmed piece may jump
        if (v < lim && v > -lim) {
          const gx = d[i < nx - 1 ? q + 1 : q] - d[i > 0 ? q - 1 : q], gy = d[j < ny - 1 ? q + sy : q] - d[j > 0 ? q - sy : q], gz = d[kk < nz - 1 ? q + sz : q] - d[kk > 0 ? q - sz : q];
          const g = Math.sqrt(gx * gx + gy * gy + gz * gz) / (2 * h);
          v /= g < 0.6 ? 0.6 : g > 2.5 ? 2.5 : g;
        }
        const a = V[p];
        let r;
        if (mode === 'cut') v = -v;
        if (mode === 'add') r = a < v ? a : v;
        else r = a > v ? a : v;
        if (k > 0) {
          const t = k - Math.abs(a - v);
          if (t > 0) r += ((mode === 'add' ? -1 : 1) * t * t) / (4 * k);
        }
        V[p] = r > band ? band : r < -band ? -band : r;
      }
    }
    return this;
  }
}

/** Signed distance to a closed polygon (negative inside), looked up from a grid of step `h`. */
export function outline(pts, h) {
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [u, v] of pts) {
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const m = 0.03;
  u0 -= m; v0 -= m; u1 += m; v1 += m;
  const nu = Math.ceil((u1 - u0) / h) + 1, nv = Math.ceil((v1 - v0) / h) + 1;
  const D = new Float32Array(nu * nv).fill(1e3);
  const n = pts.length;
  const R = m;
  // distance near the line; the sign by the even-odd rule row by row
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const du = b[0] - a[0], dv = b[1] - a[1], l2 = du * du + dv * dv || 1e-12;
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R - u0) / h)), i1 = Math.min(nu - 1, Math.ceil((Math.max(a[0], b[0]) + R - u0) / h));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R - v0) / h)), j1 = Math.min(nv - 1, Math.ceil((Math.max(a[1], b[1]) + R - v0) / h));
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) {
      const pu = u0 + q * h - a[0], pv = v0 + j * h - a[1];
      const t = clamp((pu * du + pv * dv) / l2);
      const e = Math.hypot(pu - du * t, pv - dv * t);
      if (e < D[q + nu * j]) D[q + nu * j] = e;
    }
  }
  for (let j = 0; j < nv; j++) {
    const y = v0 + j * h + 1e-7;
    const xs = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((a, b) => a - b);
    let c = 0;
    for (let q = 0; q < nu; q++) {
      const x = u0 + q * h;
      while (c < xs.length && xs[c] < x) c++;
      const s = Math.min(D[q + nu * j], R);
      D[q + nu * j] = c & 1 ? -s : s;
    }
  }
  return (u, v) => {
    const a = (u - u0) / h, b = (v - v0) / h;
    if (a < 0 || b < 0 || a >= nu - 1 || b >= nv - 1) return m;
    const i = a | 0, j = b | 0, s = a - i, t = b - j, p = i + nu * j;
    return (D[p] * (1 - s) + D[p + 1] * s) * (1 - t) + (D[p + nu] * (1 - s) + D[p + nu + 1] * s) * t;
  };
}

/** A smooth function through table rows `[y, a, b, c, ...]` (y rising): returns `y => [a, b, c, ...]`. */
export function table(rows) {
  const n = rows.length, m = rows[0].length;
  // monotone cubic slopes (Fritsch and Carlson): no overshoot between the rows
  const S = [];
  for (let c = 1; c < m; c++) {
    const dl = [];
    for (let i = 0; i + 1 < n; i++) dl.push((rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0]));
    const s = [dl[0]];
    for (let i = 1; i + 1 < n; i++) s.push(dl[i - 1] * dl[i] <= 0 ? 0 : (2 * dl[i - 1] * dl[i]) / (dl[i - 1] + dl[i]));
    s.push(dl[n - 2]);
    S.push(s);
  }
  return (y) => {
    const out = new Array(m - 1);
    if (y <= rows[0][0]) { for (let c = 1; c < m; c++) out[c - 1] = rows[0][c]; return out; }
    if (y >= rows[n - 1][0]) { for (let c = 1; c < m; c++) out[c - 1] = rows[n - 1][c]; return out; }
    let i = 0;
    while (rows[i + 1][0] < y) i++;
    const H = rows[i + 1][0] - rows[i][0], t = (y - rows[i][0]) / H, t2 = t * t, t3 = t2 * t;
    for (let c = 1; c < m; c++) {
      out[c - 1] = (2 * t3 - 3 * t2 + 1) * rows[i][c] + (t3 - 2 * t2 + t) * H * S[c - 1][i] + (-2 * t3 + 3 * t2) * rows[i + 1][c] + (t3 - t2) * H * S[c - 1][i + 1];
    }
    return out;
  };
}

/**
 * A mass through its silhouettes: rows `[y, xRight, xLeft, zBack, zFront]` (the extents of each level section, an
 * oval whose front and back halves differ in depth). `o.n` = the exponent of the oval (2 an ellipse, more is
 * squarer); beyond the first and last rows it ends flat. Returns the `row` form `Clay.add` takes.
 */
export function loft(rows, o = {}) {
  const T = table(rows), n = o.n || 2, y0 = rows[0][0], y1 = rows[rows.length - 1][0];
  return (y) => {
    const [xa, xb, za, zb] = T(y);
    const cx = (xa + xb) / 2, rx = Math.max(1e-3, (xb - xa) / 2), cz = o.cz === undefined ? (za + zb) / 2 : o.cz;
    const rf = Math.max(1e-3, zb - cz), rb = Math.max(1e-3, cz - za);
    // the slope of the sides makes the level distance too long: take it back
    const e = 0.004, a = T(y - e), b = T(y + e);
    const sl = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]), Math.abs(b[3] - a[3])) / (2 * e);
    const c = 1 / Math.sqrt(1 + 0.5 * sl * sl);
    const end = Math.max(y0 - y, y - y1);
    return (x, z) => {
      const px = (x - cx) / rx, rz = z > cz ? rf : rb, pz = (z - cz) / rz;
      let d;
      const far = Math.max(Math.abs(px) * rx - rx, Math.abs(pz) * rz - rz);
      // well outside, the distance to the box of the section does
      if (far > 0.05) return Math.max(far * c, end);
      if (n === 2) {
        const k0 = Math.sqrt(px * px + pz * pz);
        if (k0 < 1e-4) d = -Math.min(rx, rz);
        else d = (k0 * (k0 - 1)) / Math.sqrt((px / rx) * (px / rx) + (pz / rz) * (pz / rz));
      } else {
        const ax = Math.abs(px), az = Math.abs(pz);
        const s = Math.pow(ax, n) + Math.pow(az, n);
        if (s < 1e-6) d = -Math.min(rx, rz);
        else {
          const k0 = Math.pow(s, 1 / n);
          const gx = Math.pow(ax / k0, n - 1) / rx, gz = Math.pow(az / k0, n - 1) / rz;
          d = (k0 - 1) / Math.sqrt(gx * gx + gz * gz);
        }
      }
      d *= c;
      return end > -0.05 ? Math.max(d, end) : d;
    };
  };
}

/** Smooth value noise in space, -1..1; `f` = cells per metre. */
export function noise3(x, y, z, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = x - i, v = y - j, w = z - k;
  const h = (a, b, c) => {
    let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647) ^ Math.imul(seed + 1, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const s = (t) => t * t * (3 - 2 * t);
  const U = s(u), Vv = s(v), W = s(w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(i, j, k), h(i + 1, j, k), U), l(h(i, j + 1, k), h(i + 1, j + 1, k), U), Vv), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), U), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), U), Vv), W);
}
