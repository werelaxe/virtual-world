/**
 * A small procedural geometry builder for the street furniture and barrier models (DOM-free, pure).
 *
 * Every vertex carries, besides position and normal:
 * - `color` (sRGB bytes, converted to linear in the shader),
 * - `aMat` (4 bytes, not normalised): roughness × 255, metalness × 255, flags (FLAG_*), part code (PART_*),
 * - `aAux` (3 floats): data of the part (the pivot of a clock hand, the distance along a flag cloth...).
 *
 * Models are built in metres with y up and the front towards +z. A transform stack (translate / rotate) is
 * applied to every point and normal; scaling is done by the sizes passed to the primitives, never by the stack.
 *
 * ```js
 * const b = new Builder();
 * b.color('#1C1E1F').rough(0.6).metal(0.4);
 * b.push(); b.translate(0, 0.4, 0); b.cyl(0.05, 0, 0.8, 10); b.pop();
 * const data = b.finish();   // MeshData of geom/meshbuf.js
 * ```
 */
import earcut from 'earcut';

/** Vertex flag bits (aMat.z). */
export const FLAG = Object.freeze({ TINT: 1, NOSNOW: 2, GLASS: 4 });

/**
 * Part codes (aMat.w): what the shader does with a vertex.
 * Lamps of the signal heads, clock hands, flag cloth, lit panels, flowers.
 */
export const PART = Object.freeze({
  NONE: 0,
  LAMP_RED: 1,
  LAMP_AMBER: 2,
  LAMP_GREEN: 3,
  PED_RED: 4,
  PED_GREEN: 5,
  HAND_HOUR: 6,
  HAND_MIN: 7,
  FLAG: 8,
  LIT: 9, // glows at night in its own colour (light boxes, lit dials, shelter lamps)
  LED: 10, // amber LED text, always on
  FLOWERS: 11, // shown in the flower season only
  HAND_HOUR_BACK: 12,
  HAND_MIN_BACK: 13,
  POSTER: 14, // poster colour, hue shifted per instance, lit at night
  WATER: 15, // moving water (fountain material)
  LAMP_WHITE: 16, // tram signal lunar lamps
  BRICK: 17, // brickwork drawn by the shader (courses along the instance's x)
  PO2: 18, // the diamond relief of a PO-2 concrete fence panel
  RIBS: 19, // the ribs of a profiled sheet
  PLANKS: 20, // vertical planks with gaps
  STONE: 21, // dressed granite blocks (courses along the instance's x), weathered
  LAMP_ALWAYS: 22, // burns day and night, dimly, in its own colour (the passage behind the doors of an underpass, its sign)
});

/** sRGB bytes of a colour given as '#rrggbb', 0xrrggbb or [r, g, b] (bytes). */
export function rgb(c) {
  if (Array.isArray(c)) return c;
  if (typeof c === 'number') return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const s = String(c).replace('#', '');
  const v = parseInt(s.length === 3 ? s.replace(/(.)/g, '$1$1') : s, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** A colour scaled (darker < 1 < lighter), clamped to bytes. */
export function shade(c, k) {
  const [r, g, b] = rgb(c);
  return [Math.min(255, Math.round(r * k)), Math.min(255, Math.round(g * k)), Math.min(255, Math.round(b * k))];
}

export class Builder {
  constructor() {
    this.P = [];
    this.N = [];
    this.C = [];
    this.M = [];
    this.A = [];
    this.I = [];
    // 3x4 matrix, column-major rotation + translation
    this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    this.stack = [];
    this._c = [128, 128, 128];
    this._r = 200;
    this._mt = 0;
    this._f = 0;
    this._p = 0;
    this._a = [0, 0, 0];
  }

  /* ----------------------------------------------------------------------------------------- state */

  color(c) {
    this._c = rgb(c);
    return this;
  }
  rough(r) {
    this._r = Math.max(0, Math.min(255, Math.round(r * 255)));
    return this;
  }
  metal(m) {
    this._mt = Math.max(0, Math.min(255, Math.round(m * 255)));
    return this;
  }
  flags(f) {
    this._f = f & 255;
    return this;
  }
  part(p) {
    this._p = p & 255;
    return this;
  }
  aux(x = 0, y = 0, z = 0) {
    this._a = [x, y, z];
    return this;
  }
  /** Colour, roughness, metalness in one call; resets flags and part. */
  mat(c, rough = 0.8, metal = 0) {
    return this.color(c).rough(rough).metal(metal).flags(0).part(0).aux();
  }

  /* ------------------------------------------------------------------------------------- transform */

  push() {
    this.stack.push(this.m.slice());
    return this;
  }
  pop() {
    this.m = this.stack.pop() || [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    return this;
  }
  translate(x, y, z) {
    const m = this.m;
    m[9] += m[0] * x + m[3] * y + m[6] * z;
    m[10] += m[1] * x + m[4] * y + m[7] * z;
    m[11] += m[2] * x + m[5] * y + m[8] * z;
    return this;
  }
  _rot(r) {
    // m = m * r (r a 3x3 column-major)
    const m = this.m;
    const o = m.slice(0, 9);
    for (let c = 0; c < 3; c++) {
      for (let row = 0; row < 3; row++) m[c * 3 + row] = o[row] * r[c * 3] + o[3 + row] * r[c * 3 + 1] + o[6 + row] * r[c * 3 + 2];
    }
    return this;
  }
  rotateY(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this._rot([c, 0, -s, 0, 1, 0, s, 0, c]);
  }
  rotateX(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this._rot([1, 0, 0, 0, c, s, 0, -s, c]);
  }
  rotateZ(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this._rot([c, s, 0, -s, c, 0, 0, 0, 1]);
  }

  _tp(x, y, z) {
    const m = this.m;
    return [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]];
  }
  _tn(x, y, z) {
    const m = this.m;
    const nx = m[0] * x + m[3] * y + m[6] * z;
    const ny = m[1] * x + m[4] * y + m[7] * z;
    const nz = m[2] * x + m[5] * y + m[8] * z;
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  }

  /* ---------------------------------------------------------------------------------------- vertices */

  /** Add a vertex in model coordinates of the current transform; returns its index. */
  v(x, y, z, nx, ny, nz) {
    const p = this._tp(x, y, z);
    const n = this._tn(nx, ny, nz);
    this.P.push(p[0], p[1], p[2]);
    this.N.push(n[0], n[1], n[2]);
    this.C.push(this._c[0], this._c[1], this._c[2]);
    this.M.push(this._r, this._mt, this._f, this._p);
    this.A.push(this._a[0], this._a[1], this._a[2]);
    return this.P.length / 3 - 1;
  }

  /** Flat polygon (convex, counter-clockwise seen from its front), normal computed from the first three points. */
  poly(pts) {
    const n = pts.length;
    if (n < 3) return this;
    const [a, b, c] = pts;
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return this;
    nx /= l;
    ny /= l;
    nz /= l;
    const base = this.P.length / 3;
    for (const p of pts) this.v(p[0], p[1], p[2], nx, ny, nz);
    for (let k = 1; k + 1 < n; k++) this.I.push(base, base + k, base + k + 1);
    return this;
  }
  tri(a, b, c) {
    return this.poly([a, b, c]);
  }
  quad(a, b, c, d) {
    return this.poly([a, b, c, d]);
  }

  /**
   * Axis-aligned box between two corners. `skip` bit mask of faces left out: 1 -x, 2 +x, 4 -y, 8 +y, 16 -z, 32 +z.
   */
  box(x0, y0, z0, x1, y1, z1, skip = 0) {
    if (!(skip & 32)) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!(skip & 16)) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!(skip & 2)) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!(skip & 1)) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!(skip & 8)) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!(skip & 4)) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  /** Box centred at (cx, cy, cz) with full sizes. */
  cbox(cx, cy, cz, sx, sy, sz, skip = 0) {
    return this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip);
  }

  /**
   * Surface of revolution around the y axis. `profile`: [[radius, y], ...] from bottom to top.
   * @param {number} seg segments around
   * @param {Object} [o] `smooth` (default true) smooth normals around and along; `cap0` / `cap1` close the
   *   bottom / top with a flat disc; `a0`, `a1` angle range (default full turn)
   */
  lathe(profile, seg, o = {}) {
    const smooth = o.smooth !== false;
    const a0 = o.a0 || 0;
    const a1 = o.a1 === undefined ? Math.PI * 2 : o.a1;
    const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
    const n = profile.length;
    // normals of the profile segments (in r-y plane), outward
    const segN = [];
    for (let k = 0; k + 1 < n; k++) {
      const dr = profile[k + 1][0] - profile[k][0];
      const dy = profile[k + 1][1] - profile[k][1];
      const l = Math.hypot(dr, dy) || 1;
      segN.push([dy / l, -dr / l]);
    }
    const ring = seg + (full ? 0 : 1);
    if (smooth) {
      // per profile vertex: average of adjacent segment normals unless the angle is sharp
      const vn = [];
      for (let k = 0; k < n; k++) {
        const pa = segN[k - 1];
        const pb = segN[k];
        if (pa && pb && pa[0] * pb[0] + pa[1] * pb[1] > 0.7) vn.push([[(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]]);
        else vn.push([pa || pb, pb || pa]);
      }
      for (let k = 0; k + 1 < n; k++) {
        const na = vn[k].length === 2 ? vn[k][1] : vn[k][0];
        const nb = vn[k + 1][0];
        const base = this.P.length / 3;
        for (let s = 0; s < ring; s++) {
          const a = a0 + ((a1 - a0) * s) / seg;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          this.v(profile[k][0] * sa, profile[k][1], profile[k][0] * ca, na[0] * sa, na[1], na[0] * ca);
          this.v(profile[k + 1][0] * sa, profile[k + 1][1], profile[k + 1][0] * ca, nb[0] * sa, nb[1], nb[0] * ca);
        }
        for (let s = 0; s < seg; s++) {
          const i0 = base + s * 2;
          const i1 = base + ((s + 1) % ring) * 2;
          this.I.push(i0, i1, i1 + 1, i0, i1 + 1, i0 + 1);
        }
      }
    } else {
      for (let k = 0; k + 1 < n; k++) {
        for (let s = 0; s < seg; s++) {
          const aa = a0 + ((a1 - a0) * s) / seg;
          const ab = a0 + ((a1 - a0) * (s + 1)) / seg;
          const p = (r, y, a) => [r * Math.sin(a), y, r * Math.cos(a)];
          const q = [p(profile[k][0], profile[k][1], aa), p(profile[k][0], profile[k][1], ab), p(profile[k + 1][0], profile[k + 1][1], ab), p(profile[k + 1][0], profile[k + 1][1], aa)];
          if (profile[k][0] < 1e-6) this.tri(q[0], q[2], q[3]);
          else if (profile[k + 1][0] < 1e-6) this.tri(q[0], q[1], q[2]);
          else this.quad(q[0], q[1], q[2], q[3]);
        }
      }
    }
    if (o.cap0 && profile[0][0] > 1e-6) this.disc(profile[0][0], profile[0][1], seg, -1, a0, a1);
    if (o.cap1 && profile[n - 1][0] > 1e-6) this.disc(profile[n - 1][0], profile[n - 1][1], seg, 1, a0, a1);
    return this;
  }

  /** Horizontal disc at height y facing up (dir 1) or down (dir -1). */
  disc(r, y, seg, dir = 1, a0 = 0, a1 = Math.PI * 2) {
    const base = this.P.length / 3;
    this.v(0, y, 0, 0, dir, 0);
    for (let s = 0; s <= seg; s++) {
      const a = a0 + ((a1 - a0) * s) / seg;
      this.v(r * Math.sin(a), y, r * Math.cos(a), 0, dir, 0);
    }
    for (let s = 0; s < seg; s++) {
      if (dir > 0) this.I.push(base, base + 1 + s, base + 2 + s);
      else this.I.push(base, base + 2 + s, base + 1 + s);
    }
    return this;
  }

  /** Cylinder (or cone with r1) around y from y0 to y1. */
  cyl(r, y0, y1, seg = 8, o = {}) {
    const r1 = o.r1 === undefined ? r : o.r1;
    return this.lathe(
      [
        [r, y0],
        [r1, y1],
      ],
      seg,
      { smooth: o.smooth !== false, cap0: o.cap0 !== false && o.caps !== false, cap1: o.cap1 !== false && o.caps !== false },
    );
  }

  /** Sphere (or part of one from latitude lat0 to lat1, radians from -pi/2 to pi/2) centred at y. */
  sphere(r, y, seg = 10, rings = 6, lat0 = -Math.PI / 2, lat1 = Math.PI / 2) {
    const prof = [];
    for (let k = 0; k <= rings; k++) {
      const la = lat0 + ((lat1 - lat0) * k) / rings;
      prof.push([Math.max(0, r * Math.cos(la)), y + r * Math.sin(la)]);
    }
    return this.lathe(prof, seg, { smooth: true });
  }

  /**
   * Prism of a polygon in the x-y plane (points counter-clockwise seen from +z), from z0 to z1.
   * `sides` false leaves out the walls; `front`/`back` false leave out the faces at z1 / z0.
   */
  prism(pts, z0, z1, o = {}) {
    const flat = [];
    for (const p of pts) flat.push(p[0], p[1]);
    const tris = earcut(flat);
    // earcut does not promise a winding: make every triangle counter-clockwise
    for (let k = 0; k < tris.length; k += 3) {
      const a = pts[tris[k]];
      const b = pts[tris[k + 1]];
      const c = pts[tris[k + 2]];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) {
        const t = tris[k + 1];
        tris[k + 1] = tris[k + 2];
        tris[k + 2] = t;
      }
    }
    if (o.front !== false) {
      const base = this.P.length / 3;
      for (const p of pts) this.v(p[0], p[1], z1, 0, 0, 1);
      for (let k = 0; k < tris.length; k += 3) this.I.push(base + tris[k], base + tris[k + 1], base + tris[k + 2]);
    }
    if (o.back !== false) {
      const base = this.P.length / 3;
      for (const p of pts) this.v(p[0], p[1], z0, 0, 0, -1);
      for (let k = 0; k < tris.length; k += 3) this.I.push(base + tris[k], base + tris[k + 2], base + tris[k + 1]);
    }
    if (o.sides !== false) {
      const n = pts.length;
      for (let k = 0; k < n; k++) {
        const a = pts[k];
        const b = pts[(k + 1) % n];
        this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]);
      }
    }
    return this;
  }

  /**
   * A round tube along a polyline of 3D points (open ends).
   */
  tube(pts, r, seg = 6) {
    const n = pts.length;
    if (n < 2) return this;
    // frames: tangent, and a normal kept as parallel as possible
    let prevN = null;
    const rings = [];
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)];
      const b = pts[Math.min(n - 1, k + 1)];
      let tx = b[0] - a[0];
      let ty = b[1] - a[1];
      let tz = b[2] - a[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl;
      ty /= tl;
      tz /= tl;
      let nx;
      let ny;
      let nz;
      if (prevN) {
        // remove the tangent part of the previous normal
        const d = prevN[0] * tx + prevN[1] * ty + prevN[2] * tz;
        nx = prevN[0] - d * tx;
        ny = prevN[1] - d * ty;
        nz = prevN[2] - d * tz;
      } else {
        const up = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        nx = up[1] * tz - up[2] * ty;
        ny = up[2] * tx - up[0] * tz;
        nz = up[0] * ty - up[1] * tx;
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      prevN = [nx, ny, nz];
      const bx = ty * nz - tz * ny;
      const by = tz * nx - tx * nz;
      const bz = tx * ny - ty * nx;
      const ring = [];
      for (let s = 0; s < seg; s++) {
        const ang = (s / seg) * Math.PI * 2;
        const c = Math.cos(ang);
        const si = Math.sin(ang);
        const ox = nx * c + bx * si;
        const oy = ny * c + by * si;
        const oz = nz * c + bz * si;
        ring.push(this.v(pts[k][0] + ox * r, pts[k][1] + oy * r, pts[k][2] + oz * r, ox, oy, oz));
      }
      rings.push(ring);
    }
    for (let k = 0; k + 1 < n; k++) {
      for (let s = 0; s < seg; s++) {
        const a = rings[k][s];
        const b = rings[k][(s + 1) % seg];
        const c = rings[k + 1][(s + 1) % seg];
        const d = rings[k + 1][s];
        this.I.push(a, b, c, a, c, d);
      }
    }
    return this;
  }

  /** Append another builder's geometry (already in model space) through the current transform. */
  append(other) {
    const base = this.P.length / 3;
    for (let k = 0; k < other.P.length; k += 3) {
      const p = this._tp(other.P[k], other.P[k + 1], other.P[k + 2]);
      const n = this._tn(other.N[k], other.N[k + 1], other.N[k + 2]);
      this.P.push(p[0], p[1], p[2]);
      this.N.push(n[0], n[1], n[2]);
    }
    this.C.push(...other.C);
    this.M.push(...other.M);
    this.A.push(...other.A);
    for (const i of other.I) this.I.push(base + i);
    return this;
  }

  /**
   * Run `fn` and turn everything it added inside out (reversed winding, negated normals): the inner skin of a
   * visor or a basin seen from inside.
   */
  flipped(fn) {
    const i0 = this.I.length;
    const v0 = this.P.length / 3;
    fn(this);
    for (let k = i0; k < this.I.length; k += 3) {
      const t = this.I[k + 1];
      this.I[k + 1] = this.I[k + 2];
      this.I[k + 2] = t;
    }
    for (let k = v0 * 3; k < this.N.length; k++) this.N[k] = -this.N[k];
    return this;
  }

  /** Run `fn` twice: once as it is and once inside out (a thin double-sided shell). */
  twoSided(fn) {
    fn(this);
    return this.flipped(fn);
  }

  get triangles() {
    return this.I.length / 3;
  }

  /**
   * The finished mesh.
   * @returns {import('../geom/meshbuf.js').MeshData}
   */
  finish() {
    const count = this.P.length / 3;
    const position = Float32Array.from(this.P);
    const normal = new Int8Array(this.N.length);
    for (let k = 0; k < this.N.length; k++) normal[k] = Math.max(-127, Math.min(127, Math.round(this.N[k] * 127)));
    const color = Uint8Array.from(this.C);
    const aMat = Uint8Array.from(this.M);
    const aAux = Float32Array.from(this.A);
    const index = count < 65536 ? Uint16Array.from(this.I) : Uint32Array.from(this.I);
    const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < position.length; k += 3) {
      for (let a = 0; a < 3; a++) {
        const v = position[k + a];
        if (v < bounds[a]) bounds[a] = v;
        if (v > bounds[a + 3]) bounds[a + 3] = v;
      }
    }
    if (count === 0) bounds.splice(0, 6, 0, 0, 0, 0, 0, 0);
    return { attributes: { position, normal, color, aMat, aAux }, index, count, triangles: this.I.length / 3, bounds };
  }
}

/** Item sizes of the custom attributes, for `geometryFromMeshData`. */
export const ITEM_SIZES = Object.freeze({ aMat: 4, aAux: 3 });
