/**
 * A small mesh builder for the procedural horses and carriages: plain typed arrays, no three.js, so the models
 * are built in a worker (src/workers/tasks/carriages.js) and unit tested in node.
 *
 * A vertex is 14 floats: position (3), normal (3), `a` (4) and `b` (4). What `a` and `b` mean is up to the model
 * (horse.js: rig and paint; vehicles.js: part, region, group, aux).
 *
 * ```js
 * const m = new MeshBuilder();
 * m.setA(PART.BODY, 0, 0, 0); m.setB(REGION.COAT, 0, 0, 1);
 * m.loft(rings, { capStart: true, capEnd: true });   // rings: [[x, y, z, ...], ...] of equal length
 * m.box(cx, cy, cz, hx, hy, hz);                     // axis-aligned, flat shaded
 * const { vertices, indices } = m.finish();
 * ```
 */

/** Floats per vertex. */
export const VSTRIDE = 14;

export class MeshBuilder {
  constructor() {
    /** @type {number[]} */
    this.v = [];
    /** @type {number[]} */
    this.i = [];
    this.a = [0, 0, 0, 0];
    this.b = [0, 0, 0, 0];
    /** Optional per-vertex hook `(x, y, z, a, b) => void` that may change `a` / `b` before they are stored. */
    this.hook = null;
  }

  /** Number of vertices so far. */
  get count() {
    return this.v.length / VSTRIDE;
  }

  /** Number of triangles so far. */
  get triangles() {
    return this.i.length / 3;
  }

  setA(a0, a1 = 0, a2 = 0, a3 = 0) {
    this.a[0] = a0;
    this.a[1] = a1;
    this.a[2] = a2;
    this.a[3] = a3;
    return this;
  }

  setB(b0, b1 = 0, b2 = 0, b3 = 0) {
    this.b[0] = b0;
    this.b[1] = b1;
    this.b[2] = b2;
    this.b[3] = b3;
    return this;
  }

  /** Add one vertex with the current `a` / `b`. @returns {number} its index */
  vertex(x, y, z, nx, ny, nz) {
    const l = Math.hypot(nx, ny, nz) || 1;
    const a = this.a;
    const b = this.b;
    if (this.hook) {
      const a2 = a.slice();
      const b2 = b.slice();
      this.hook(x, y, z, a2, b2);
      this.v.push(x, y, z, nx / l, ny / l, nz / l, a2[0], a2[1], a2[2], a2[3], b2[0], b2[1], b2[2], b2[3]);
    } else this.v.push(x, y, z, nx / l, ny / l, nz / l, a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3]);
    return this.count - 1;
  }

  tri(p, q, r) {
    this.i.push(p, q, r);
  }

  quad(p, q, r, s) {
    this.i.push(p, q, r, p, r, s);
  }

  /**
   * A smooth surface through rings of points. Every ring has the same number of points; consecutive rings are
   * joined into quads. Normals come from the grid (central differences), pointing away from the ring centre.
   * @param {number[][]} rings each `[x0, y0, z0, x1, y1, z1, ...]`
   * @param {Object} [o]
   * @param {boolean} [o.closed] the ring is closed (default true): the last point joins the first
   * @param {boolean} [o.capStart] close the first ring with a fan @param {boolean} [o.capEnd]
   * @param {(k: number, j: number, a: number[], b: number[]) => void} [o.attr] set `a` / `b` per ring k, point j
   * @param {boolean} [o.flip] reverse the winding (normals point the other way)
   * @returns {number} index of the first vertex
   */
  loft(rings, o = {}) {
    const closed = o.closed !== false;
    const R = rings.length;
    const N = rings[0].length / 3;
    const first = this.count;
    const P = (k, j) => {
      const r = rings[Math.max(0, Math.min(R - 1, k))];
      const jj = closed ? ((j % N) + N) % N : Math.max(0, Math.min(N - 1, j));
      return [r[jj * 3], r[jj * 3 + 1], r[jj * 3 + 2]];
    };
    const centre = (k) => {
      const r = rings[k];
      let x = 0;
      let y = 0;
      let z = 0;
      for (let j = 0; j < N; j++) {
        x += r[j * 3];
        y += r[j * 3 + 1];
        z += r[j * 3 + 2];
      }
      return [x / N, y / N, z / N];
    };
    for (let k = 0; k < R; k++) {
      const c = centre(k);
      for (let j = 0; j < N; j++) {
        const p = P(k, j);
        const u0 = P(k, j - 1);
        const u1 = P(k, j + 1);
        const w0 = P(k - 1, j);
        const w1 = P(k + 1, j);
        const tu = [u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]];
        const tw = [w1[0] - w0[0], w1[1] - w0[1], w1[2] - w0[2]];
        let n = [tu[1] * tw[2] - tu[2] * tw[1], tu[2] * tw[0] - tu[0] * tw[2], tu[0] * tw[1] - tu[1] * tw[0]];
        const out = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
        let len = Math.hypot(n[0], n[1], n[2]);
        if (len < 1e-9) {
          n = out;
          len = Math.hypot(n[0], n[1], n[2]) || 1;
        }
        if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
        if (o.flip) n = [-n[0], -n[1], -n[2]];
        if (o.attr) o.attr(k, j, this.a, this.b);
        this.vertex(p[0], p[1], p[2], n[0], n[1], n[2]);
      }
    }
    const J = closed ? N : N - 1;
    for (let k = 0; k < R - 1; k++) {
      for (let j = 0; j < J; j++) {
        const j1 = (j + 1) % N;
        const a = first + k * N + j;
        const b = first + k * N + j1;
        const c = first + (k + 1) * N + j1;
        const d = first + (k + 1) * N + j;
        if (o.flip) this.quad(a, d, c, b);
        else this.quad(a, b, c, d);
      }
    }
    const cap = (k, end) => {
      const c = centre(k);
      const r = rings[k];
      // the cap normal: along the loft direction
      const k2 = end ? Math.max(0, k - 1) : Math.min(R - 1, k + 1);
      const c2 = centre(k2);
      let n = [c[0] - c2[0], c[1] - c2[1], c[2] - c2[2]];
      if (Math.hypot(n[0], n[1], n[2]) < 1e-9) n = [0, 1, 0];
      if (o.attr) o.attr(k, -1, this.a, this.b);
      const ci = this.vertex(c[0], c[1], c[2], n[0], n[1], n[2]);
      const base = this.count;
      for (let j = 0; j < N; j++) {
        if (o.attr) o.attr(k, j, this.a, this.b);
        this.vertex(r[j * 3], r[j * 3 + 1], r[j * 3 + 2], n[0], n[1], n[2]);
      }
      for (let j = 0; j < J; j++) {
        const j1 = (j + 1) % N;
        if (end !== !!o.flip) this.tri(ci, base + j, base + j1);
        else this.tri(ci, base + j1, base + j);
      }
    };
    if (o.capStart) cap(0, false);
    if (o.capEnd) cap(R - 1, true);
    return first;
  }

  /**
   * A flat-shaded quad from four corners (counter-clockwise seen from the front).
   * @returns {number} first vertex
   */
  face(p0, p1, p2, p3) {
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p3[0] - p0[0];
    const vy = p3[1] - p0[1];
    const vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    if (Math.hypot(nx, ny, nz) < 1e-12) {
      // degenerate first corner: use the other diagonal
      const wx = p2[0] - p1[0];
      const wy = p2[1] - p1[1];
      const wz = p2[2] - p1[2];
      nx = uy * wz - uz * wy;
      ny = uz * wx - ux * wz;
      nz = ux * wy - uy * wx;
    }
    const a = this.vertex(p0[0], p0[1], p0[2], nx, ny, nz);
    this.vertex(p1[0], p1[1], p1[2], nx, ny, nz);
    this.vertex(p2[0], p2[1], p2[2], nx, ny, nz);
    this.vertex(p3[0], p3[1], p3[2], nx, ny, nz);
    this.quad(a, a + 1, a + 2, a + 3);
    return a;
  }

  /** An axis-aligned box, flat shaded. Optional `rotY` (radians) about its centre. */
  box(cx, cy, cz, hx, hy, hz, rotY = 0) {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
    const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
    this.face(v[4], v[5], v[6], v[7]); // +z
    this.face(v[1], v[0], v[3], v[2]); // -z
    this.face(v[5], v[1], v[2], v[6]); // +x
    this.face(v[0], v[4], v[7], v[3]); // -x
    this.face(v[3], v[7], v[6], v[2]); // +y
    this.face(v[0], v[1], v[5], v[4]); // -y
  }

  /**
   * A box between two points with a cross-section of `w` (lateral) x `h` (up), oriented along `a -> b` with
   * `up` as the up hint. Flat shaded. Used for straps, poles, spokes.
   */
  beam(a, b, w, h, up = [0, 1, 0]) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(d[0], d[1], d[2]) || 1;
    const f = [d[0] / L, d[1] / L, d[2] / L];
    let r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
    let rl = Math.hypot(r[0], r[1], r[2]);
    if (rl < 1e-6) {
      r = [1, 0, 0];
      rl = 1;
    }
    r = [r[0] / rl, r[1] / rl, r[2] / rl];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const hw = w / 2;
    const hh = h / 2;
    const C = (p, sx, sy) => [p[0] + r[0] * sx + u[0] * sy, p[1] + r[1] * sx + u[1] * sy, p[2] + r[2] * sx + u[2] * sy];
    const a0 = C(a, -hw, -hh);
    const a1 = C(a, hw, -hh);
    const a2 = C(a, hw, hh);
    const a3 = C(a, -hw, hh);
    const b0 = C(b, -hw, -hh);
    const b1 = C(b, hw, -hh);
    const b2 = C(b, hw, hh);
    const b3 = C(b, -hw, hh);
    this.face(a3, a2, b2, b3); // top
    this.face(a0, b0, b1, a1); // bottom
    this.face(a1, b1, b2, a2); // right
    this.face(a0, a3, b3, b0); // left
    this.face(a0, a1, a2, a3); // start
    this.face(b1, b0, b3, b2); // end
  }

  /**
   * A smooth tube along a polyline of centres with radii, rings perpendicular to the path. `up` hint as in
   * `beam`. Sides `n`.
   * @param {number[][]} pts centres `[x, y, z]` @param {number[]|number} radius per point or one value
   */
  tube(pts, radius, n = 6, o = {}) {
    const rings = [];
    let prevR = null;
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      const q0 = pts[Math.max(0, k - 1)];
      const q1 = pts[Math.min(pts.length - 1, k + 1)];
      let f = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]];
      const fl = Math.hypot(f[0], f[1], f[2]) || 1;
      f = [f[0] / fl, f[1] / fl, f[2] / fl];
      let r;
      if (prevR) {
        // parallel transport of the previous side vector
        const d = prevR[0] * f[0] + prevR[1] * f[1] + prevR[2] * f[2];
        r = [prevR[0] - d * f[0], prevR[1] - d * f[1], prevR[2] - d * f[2]];
      } else {
        const up = o.up || (Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
        r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
      }
      const rl = Math.hypot(r[0], r[1], r[2]) || 1;
      r = [r[0] / rl, r[1] / rl, r[2] / rl];
      prevR = r;
      const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const rad = Array.isArray(radius) ? radius[k] : radius;
      const ring = [];
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2;
        const cx = Math.cos(a) * rad;
        const cy = Math.sin(a) * rad;
        ring.push(p[0] + r[0] * cx + u[0] * cy, p[1] + r[1] * cx + u[1] * cy, p[2] + r[2] * cx + u[2] * cy);
      }
      rings.push(ring);
    }
    return this.loft(rings, { capStart: o.capStart, capEnd: o.capEnd, attr: o.attr });
  }

  /**
   * A torus (ring) in a plane: centre, unit normal of the plane, major radius R (or [Rx, Ry] for an ellipse in
   * the plane's own axes `ax`, `ay`), tube radius r.
   */
  torus(c, ax, ay, R, r, nMajor = 16, nMinor = 6, arc = Math.PI * 2, start = 0) {
    const Rx = Array.isArray(R) ? R[0] : R;
    const Ry = Array.isArray(R) ? R[1] : R;
    const nz = [ax[1] * ay[2] - ax[2] * ay[1], ax[2] * ay[0] - ax[0] * ay[2], ax[0] * ay[1] - ax[1] * ay[0]];
    const full = Math.abs(arc - Math.PI * 2) < 1e-6;
    const rings = [];
    const K = full ? nMajor : nMajor + 1;
    for (let k = 0; k < K; k++) {
      const t = start + (k / nMajor) * arc;
      const ct = Math.cos(t);
      const st = Math.sin(t);
      const p = [c[0] + ax[0] * ct * Rx + ay[0] * st * Ry, c[1] + ax[1] * ct * Rx + ay[1] * st * Ry, c[2] + ax[2] * ct * Rx + ay[2] * st * Ry];
      let o = [ax[0] * ct * Ry + ay[0] * st * Rx, ax[1] * ct * Ry + ay[1] * st * Rx, ax[2] * ct * Ry + ay[2] * st * Rx];
      const ol = Math.hypot(o[0], o[1], o[2]) || 1;
      o = [o[0] / ol, o[1] / ol, o[2] / ol];
      const ring = [];
      for (let j = 0; j < nMinor; j++) {
        const a = (j / nMinor) * Math.PI * 2;
        const ca = Math.cos(a) * r;
        const sa = Math.sin(a) * r;
        ring.push(p[0] + o[0] * ca + nz[0] * sa, p[1] + o[1] * ca + nz[1] * sa, p[2] + o[2] * ca + nz[2] * sa);
      }
      rings.push(ring);
    }
    if (full) rings.push(rings[0]);
    return this.loft(rings, {});
  }

  /**
   * An ellipsoid (UV sphere) centred at c with radii, `nu` around, `nv` from pole to pole.
   */
  ellipsoid(c, rx, ry, rz, nu = 10, nv = 6) {
    const rings = [];
    for (let k = 1; k < nv; k++) {
      const v = (k / nv) * Math.PI;
      const y = -Math.cos(v);
      const s = Math.sin(v);
      const ring = [];
      for (let j = 0; j < nu; j++) {
        const u = (j / nu) * Math.PI * 2;
        ring.push(c[0] + Math.cos(u) * s * rx, c[1] + y * ry, c[2] + Math.sin(u) * s * rz);
      }
      rings.push(ring);
    }
    return this.loft(rings, { capStart: true, capEnd: true });
  }

  /** Append another builder's geometry. */
  append(m) {
    const base = this.count;
    for (let k = 0; k < m.v.length; k++) this.v.push(m.v[k]);
    for (let k = 0; k < m.i.length; k++) this.i.push(m.i[k] + base);
  }

  /**
   * Apply a function to every vertex from `from` on: `fn(p, n, a, b)` may change the arrays in place.
   */
  transform(from, fn) {
    const v = this.v;
    const p = [0, 0, 0];
    const n = [0, 0, 0];
    const a = [0, 0, 0, 0];
    const b = [0, 0, 0, 0];
    for (let k = from * VSTRIDE; k < v.length; k += VSTRIDE) {
      for (let q = 0; q < 3; q++) {
        p[q] = v[k + q];
        n[q] = v[k + 3 + q];
      }
      for (let q = 0; q < 4; q++) {
        a[q] = v[k + 6 + q];
        b[q] = v[k + 10 + q];
      }
      fn(p, n, a, b);
      const nl = Math.hypot(n[0], n[1], n[2]) || 1;
      for (let q = 0; q < 3; q++) {
        v[k + q] = p[q];
        v[k + 3 + q] = n[q] / nl;
      }
      for (let q = 0; q < 4; q++) {
        v[k + 6 + q] = a[q];
        v[k + 10 + q] = b[q];
      }
    }
  }

  /** Mirror the geometry from `from` on in x (adds a copy, with the winding reversed). `fn` may edit attributes. */
  mirrorX(from, fn) {
    const v = this.v;
    const start = this.count;
    const nv = start - from;
    for (let k = from * VSTRIDE; k < start * VSTRIDE; k += VSTRIDE) {
      const row = v.slice(k, k + VSTRIDE);
      row[0] = -row[0];
      row[3] = -row[3];
      if (fn) fn(row);
      for (let q = 0; q < VSTRIDE; q++) v.push(row[q]);
    }
    const n0 = this.i.length;
    for (let k = 0; k < n0; k += 3) {
      const a = this.i[k];
      const b = this.i[k + 1];
      const c = this.i[k + 2];
      if (a >= from && b >= from && c >= from && a < start && b < start && c < start) this.i.push(a + nv, c + nv, b + nv);
    }
  }

  /** @returns {{vertices: Float32Array, indices: Uint32Array|Uint16Array, count: number, triangles: number}} */
  finish() {
    const vertices = new Float32Array(this.v);
    const n = this.count;
    // unit normals everywhere (a NaN or a zero normal blacks out the frame through bloom)
    for (let k = 0; k < vertices.length; k += VSTRIDE) {
      const l = Math.hypot(vertices[k + 3], vertices[k + 4], vertices[k + 5]);
      if (l > 1e-6 && Number.isFinite(l)) {
        vertices[k + 3] /= l;
        vertices[k + 4] /= l;
        vertices[k + 5] /= l;
      } else {
        vertices[k + 3] = 0;
        vertices[k + 4] = 1;
        vertices[k + 5] = 0;
      }
    }
    const indices = n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i);
    return { vertices, indices, count: n, triangles: this.i.length / 3 };
  }
}

/**
 * Expand an indexed mesh into a flat list of triangle corners (for the vertex-texture vehicles).
 * @param {{vertices: Float32Array, indices: ArrayLike<number>}} mesh
 * @returns {Float32Array} `VSTRIDE` floats per corner, 3 corners per triangle
 */
export function deindex(mesh) {
  const { vertices, indices } = mesh;
  const out = new Float32Array(indices.length * VSTRIDE);
  for (let k = 0; k < indices.length; k++) out.set(vertices.subarray(indices[k] * VSTRIDE, indices[k] * VSTRIDE + VSTRIDE), k * VSTRIDE);
  return out;
}
