/**
 * Buffers of the signage meshes (DOM-free, pure): `BodyWriter` collects the solid parts (plates, lantern bodies,
 * boards, brackets, awnings, flags) of a tile into one indexed mesh, `GlyphWriter` the letters into one list of
 * instanced quads. Both work in a local frame: `o` a point on the wall, `r` along the wall (the reader's right),
 * `u` up, `n` out of the wall towards the reader; a local point `(a, b, c)` is `o + a·r + b·u + c·n`.
 *
 * Body vertex attributes: `position` (Float32 ×3, tile-local), `normal` (Int8 ×3 normalised), `color`
 * (Uint8 ×3 normalised, **sRGB**: the material converts), `aInfo` (Uint8 ×4: material class, light class,
 * wave weight 0..255, visibility class; see `MAT`, `LIT`, `VIS`).
 *
 * Glyph instance attributes: `iPos`, `iRight`, `iUp` (Float32 ×3: the corner of the cell quad and its two
 * edges), `iCell` (Float32: atlas cell), `iColor` (Uint8 ×4 normalised: sRGB colour, alpha), `iInfo` (Uint8 ×4:
 * mode, light class, SDF bias + 128 in 1/256, visibility class; see `MODE`).
 */
import earcut from 'earcut';

/** Material classes of the body (`aInfo.x`): roughness and metalness are looked up by the material. */
export const MAT = Object.freeze({
  ENAMEL: 0, STONE: 1, MARBLE: 2, BRONZE: 3, GLASS: 4, FABRIC: 5, STEEL: 6, GOLD: 7, PLASTIC: 8, PAINT: 9,
  /** the slats of a roller shutter: the material draws them 8 cm apart (shopfront.js `drawShutter`) */
  SHUTTER: 10,
});
/** Light classes (`aInfo.y`, `iInfo.y`). */
export const LIT = Object.freeze({
  NONE: 0,
  /** shines when the street lamps are on (signs, lantern letters) */
  NIGHT: 1,
  /** an LED that shines by day as well, brighter at night (pharmacy cross, metro sign) */
  ALWAYS: 2,
  /** neon tube: pale by day, bright at night */
  NEON: 3,
  /** the warm glass of a house lantern (type B): glows at night */
  LANTERN: 4,
  /** a halo on the wall behind dark letters */
  HALO: 5,
  /** the coloured face of a box lit from inside: deeper than its white letters (body only) */
  FACE: 6,
  /** an «Открыто» sign: shines while its shop trades (the hours ride in the upper bits, `hours`), by day too */
  OPEN: 7,
});
/** Visibility classes (`aInfo.w`, `iInfo.w`). */
export const VIS = Object.freeze({
  ALWAYS: 0, AWNING_OPEN: 1, AWNING_SHUT: 2, HOLIDAY: 3,
  /** shown while the shop trades (the «Открыто» side of a door card, the board on the pavement), and while it does not */
  SHOP_OPEN: 4, SHOP_SHUT: 5,
});
/**
 * The hours of a shop (facade/hours.js `hoursCode`) as the bits both writers add to what they write until `hours(null)`:
 * the closing code in the eights of the light byte, the opening code in the sixteens of the visibility byte (whose
 * eight is the fade class). Read by `sigOpen` of the materials.
 */
const hoursBits = (code) => (code ? [8 * (code.c & 31), 16 * (code.o & 15)] : [0, 0]);
/** Glyph modes (`iInfo.x`). */
export const MODE = Object.freeze({
  FILL: 0, SIDE: 1, HALO: 2, TUBE: 3, ENGRAVED: 4,
  /** not a letter: the light a lit sign throws on the wall round it, a soft-edged rectangle (`GlyphWriter.glow`) */
  GLOW: 5,
});

/** Numbers per spill light of a shop window: `x, y, z, width, trade (+ 16 on a first-class street), tenant 0..1`. */
export const SPILL_STRIDE = 6;

class Grow {
  constructor(Type, n) {
    this.Type = Type;
    this.a = new Type(n);
    this.n = 0;
  }
  ensure(k) {
    if (this.n + k <= this.a.length) return;
    let len = this.a.length * 2;
    while (len < this.n + k) len *= 2;
    const b = new this.Type(len);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
  view() {
    return this.a.slice(0, this.n);
  }
  /** Append the contents of another Grow of the same type. */
  push(o) {
    this.ensure(o.n);
    this.a.set(o.a.subarray(0, o.n), this.n);
    this.n += o.n;
  }
}

/** A local frame. */
export class Frame {
  /**
   * @param {number[]} o origin, tile-local metres (three.js axes: x east, y up, z south)
   * @param {number[]} r unit vector along the wall (reading direction)
   * @param {number[]} n unit vector out of the wall
   * @param {number[]} [u] up (default world up)
   */
  constructor(o, r, n, u = [0, 1, 0]) {
    this.o = o;
    this.r = r;
    this.n = n;
    this.u = u;
  }
  /** World point of local (a, b, c). */
  p(a, b, c) {
    const { o, r, u, n } = this;
    return [o[0] + a * r[0] + b * u[0] + c * n[0], o[1] + a * r[1] + b * u[1] + c * n[1], o[2] + a * r[2] + b * u[2] + c * n[2]];
  }
  /** World direction of local (a, b, c). */
  d(a, b, c) {
    const { r, u, n } = this;
    return [a * r[0] + b * u[0] + c * n[0], a * r[1] + b * u[1] + c * n[1], a * r[2] + b * u[2] + c * n[2]];
  }
  /** A frame moved to local (a, b, c), turned by `ang` radians about its up axis (positive turns r towards n). */
  sub(a, b, c, ang = 0) {
    const o = this.p(a, b, c);
    if (!ang) return new Frame(o, this.r, this.n, this.u);
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    const r = this.d(cs, 0, sn);
    const n = this.d(-sn, 0, cs);
    return new Frame(o, r, n, this.u);
  }
}

const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export class BodyWriter {
  constructor() {
    this.pos = new Grow(Float32Array, 4096 * 3);
    this.nrm = new Grow(Int8Array, 4096 * 3);
    this.col = new Grow(Uint8Array, 4096 * 3);
    this.inf = new Grow(Uint8Array, 4096 * 4);
    this.idx = new Grow(Uint32Array, 8192);
    this.c = [255, 255, 255];
    this.i = [0, 0, 0, 0];
    /** Fade class added to the visibility byte as `8 * fadeClass`: 1 = a close thing (material `uSigFadeClose`). */
    this.fadeClass = 0;
    this.hb = [0, 0];
    /** @type {Frame} */
    this.f = null;
    this.min = [Infinity, Infinity, Infinity];
    this.max = [-Infinity, -Infinity, -Infinity];
  }
  get vertices() {
    return this.pos.n / 3;
  }
  get triangles() {
    return this.idx.n / 3;
  }
  frame(f) {
    this.f = f;
    return this;
  }
  /** Colour, sRGB bytes. */
  color(c) {
    this.c = c;
    return this;
  }
  /** Material class, light class, wave weight, visibility class. */
  info(mat = 0, lit = 0, wave = 0, vis = 0) {
    this.i = [mat, lit, wave, vis];
    return this;
  }
  /** The hours of the shop whose things follow (for `VIS.SHOP_OPEN`, `VIS.SHOP_SHUT`, `LIT.OPEN`); null ends it. */
  hours(code) {
    this.hb = hoursBits(code);
    return this;
  }
  wave(w) {
    this.i = [this.i[0], this.i[1], Math.max(0, Math.min(255, Math.round(w))), this.i[3]];
    return this;
  }
  /** Add a vertex at world point p with world normal nv. */
  vw(p, nv) {
    this.pos.ensure(3);
    this.nrm.ensure(3);
    this.col.ensure(3);
    this.inf.ensure(4);
    const k = this.pos.n / 3;
    const P = this.pos.a;
    P[this.pos.n++] = p[0];
    P[this.pos.n++] = p[1];
    P[this.pos.n++] = p[2];
    for (let q = 0; q < 3; q++) {
      if (p[q] < this.min[q]) this.min[q] = p[q];
      if (p[q] > this.max[q]) this.max[q] = p[q];
    }
    const N = this.nrm.a;
    N[this.nrm.n++] = Math.round(nv[0] * 127);
    N[this.nrm.n++] = Math.round(nv[1] * 127);
    N[this.nrm.n++] = Math.round(nv[2] * 127);
    const C = this.col.a;
    C[this.col.n++] = this.c[0];
    C[this.col.n++] = this.c[1];
    C[this.col.n++] = this.c[2];
    const I = this.inf.a;
    I[this.inf.n++] = this.i[0];
    I[this.inf.n++] = this.i[1] + this.hb[0];
    I[this.inf.n++] = this.i[2];
    I[this.inf.n++] = this.i[3] + 8 * this.fadeClass + this.hb[1];
    return k;
  }
  /** Add a vertex at local (a, b, c) with a local normal. */
  v(a, b, c, na, nb, nc) {
    return this.vw(this.f.p(a, b, c), norm3(this.f.d(na, nb, nc)));
  }
  tri(a, b, c) {
    this.idx.ensure(3);
    const I = this.idx.a;
    I[this.idx.n++] = a;
    I[this.idx.n++] = b;
    I[this.idx.n++] = c;
  }
  /** Quad from four vertex indices in counter-clockwise order (seen from the side the normal points to). */
  q(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  /** A flat quad in the frame plane c, facing +n: a0..a1 × b0..b1. */
  rect(a0, a1, b0, b1, c) {
    const v0 = this.v(a0, b0, c, 0, 0, 1);
    const v1 = this.v(a1, b0, c, 0, 0, 1);
    const v2 = this.v(a1, b1, c, 0, 0, 1);
    const v3 = this.v(a0, b1, c, 0, 0, 1);
    this.q(v0, v1, v2, v3);
  }
  /**
   * Axis-aligned box in the frame. `faces` bits: 1 front (+n), 2 back (−n), 4 left (−r), 8 right (+r), 16 bottom,
   * 32 top. Default: all but the back.
   */
  box(a0, a1, b0, b1, c0, c1, faces = 61) {
    const F = (na, nb, nc, pts) => {
      const k = pts.map(([a, b, c]) => this.v(a, b, c, na, nb, nc));
      this.q(k[0], k[1], k[2], k[3]);
    };
    if (faces & 1) F(0, 0, 1, [[a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1]]);
    if (faces & 2) F(0, 0, -1, [[a1, b0, c0], [a0, b0, c0], [a0, b1, c0], [a1, b1, c0]]);
    if (faces & 4) F(-1, 0, 0, [[a0, b0, c0], [a0, b0, c1], [a0, b1, c1], [a0, b1, c0]]);
    if (faces & 8) F(1, 0, 0, [[a1, b0, c1], [a1, b0, c0], [a1, b1, c0], [a1, b1, c1]]);
    if (faces & 16) F(0, -1, 0, [[a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1]]);
    if (faces & 32) F(0, 1, 0, [[a0, b1, c1], [a1, b1, c1], [a1, b1, c0], [a0, b1, c0]]);
  }
  /**
   * A flat outline (counter-clockwise in a, b) extruded from c0 to c1: front face at c1 and side walls.
   * @param {number[][]} pts `[[a, b], ...]`
   * @param {{back?: boolean, sides?: boolean, front?: boolean}} [opts]
   */
  prism(pts, c0, c1, opts = {}) {
    const n = pts.length;
    const faces = (c, flip) => {
      const flat = [];
      for (const p of pts) flat.push(p[0], p[1]);
      const tris = earcut(flat);
      const base = pts.map(([a, b]) => this.v(a, b, c, 0, 0, flip ? -1 : 1));
      for (let k = 0; k < tris.length; k += 3) {
        const [i0, i1, i2] = [tris[k], tris[k + 1], tris[k + 2]];
        const cr = (pts[i1][0] - pts[i0][0]) * (pts[i2][1] - pts[i0][1]) - (pts[i1][1] - pts[i0][1]) * (pts[i2][0] - pts[i0][0]);
        if (cr > 0 !== !!flip) this.tri(base[i0], base[i1], base[i2]);
        else this.tri(base[i0], base[i2], base[i1]);
      }
    };
    if (opts.front !== false) faces(c1, false);
    if (opts.back) faces(c0, true);
    if (opts.sides !== false && c1 - c0 > 1e-4) {
      for (let k = 0; k < n; k++) {
        const [a0, b0] = pts[k];
        const [a1, b1] = pts[(k + 1) % n];
        const ea = a1 - a0;
        const eb = b1 - b0;
        const l = Math.hypot(ea, eb);
        if (l < 1e-6) continue;
        const na = eb / l;
        const nb = -ea / l;
        const v0 = this.v(a0, b0, c0, na, nb, 0);
        const v1 = this.v(a1, b1, c0, na, nb, 0);
        const v2 = this.v(a1, b1, c1, na, nb, 0);
        const v3 = this.v(a0, b0, c1, na, nb, 0);
        this.q(v0, v1, v2, v3);
      }
    }
  }
  /** A band between two outlines of the same length (outer, inner; counter-clockwise) at depth c. */
  band(outer, inner, c) {
    const n = outer.length;
    const o = outer.map(([a, b]) => this.v(a, b, c, 0, 0, 1));
    const i = inner.map(([a, b]) => this.v(a, b, c, 0, 0, 1));
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      this.q(o[k], o[k1], i[k1], i[k]);
    }
  }
  /** A cylinder between two local points. */
  tube(p0, p1, rad, sides = 6, caps = false) {
    const f = this.f;
    const A = f.p(...p0);
    const B = f.p(...p1);
    const ax = norm3([B[0] - A[0], B[1] - A[1], B[2] - A[2]]);
    const ref = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let e1 = [ax[1] * ref[2] - ax[2] * ref[1], ax[2] * ref[0] - ax[0] * ref[2], ax[0] * ref[1] - ax[1] * ref[0]];
    e1 = norm3(e1);
    const e2 = [ax[1] * e1[2] - ax[2] * e1[1], ax[2] * e1[0] - ax[0] * e1[2], ax[0] * e1[1] - ax[1] * e1[0]];
    const ring = (P) => {
      const out = [];
      for (let s = 0; s < sides; s++) {
        const t = (s / sides) * Math.PI * 2;
        const nv = [e1[0] * Math.cos(t) + e2[0] * Math.sin(t), e1[1] * Math.cos(t) + e2[1] * Math.sin(t), e1[2] * Math.cos(t) + e2[2] * Math.sin(t)];
        out.push(this.vw([P[0] + nv[0] * rad, P[1] + nv[1] * rad, P[2] + nv[2] * rad], nv));
      }
      return out;
    };
    const ra = ring(A);
    const rb = ring(B);
    for (let s = 0; s < sides; s++) {
      const s1 = (s + 1) % sides;
      this.q(ra[s], ra[s1], rb[s1], rb[s]);
    }
    if (caps) {
      const cb = this.vw(B, ax);
      const rb2 = rb.map((k) => k);
      for (let s = 0; s < sides; s++) this.tri(cb, rb2[s], rb2[(s + 1) % sides]);
    }
  }
  /** A flat disc in the frame plane c facing +n. */
  disc(a, b, c, rad, seg = 12) {
    const cv = this.v(a, b, c, 0, 0, 1);
    const ring = [];
    for (let s = 0; s < seg; s++) {
      const t = (s / seg) * Math.PI * 2;
      ring.push(this.v(a + Math.cos(t) * rad, b + Math.sin(t) * rad, c, 0, 0, 1));
    }
    for (let s = 0; s < seg; s++) this.tri(cv, ring[s], ring[(s + 1) % seg]);
  }
  /** A short cylinder (a slab with a round outline) facing +n, from c0 to c1. */
  puck(a, b, c0, c1, rad, seg = 12) {
    const pts = [];
    for (let s = 0; s < seg; s++) {
      const t = (s / seg) * Math.PI * 2;
      pts.push([a + Math.cos(t) * rad, b + Math.sin(t) * rad]);
    }
    this.prism(pts, c0, c1);
  }
  /** @returns {Object|null} MeshData (see src/world/meshdata.js) */
  /** Append everything another body writer wrote (after what this one holds). */
  append(o) {
    const base = this.vertices;
    this.pos.push(o.pos);
    this.nrm.push(o.nrm);
    this.col.push(o.col);
    this.inf.push(o.inf);
    this.idx.ensure(o.idx.n);
    for (let k = 0; k < o.idx.n; k++) this.idx.a[this.idx.n++] = o.idx.a[k] + base;
    for (let q = 0; q < 3; q++) {
      this.min[q] = Math.min(this.min[q], o.min[q]);
      this.max[q] = Math.max(this.max[q], o.max[q]);
    }
    return this;
  }
  data() {
    if (!this.idx.n) return null;
    return {
      attributes: { position: this.pos.view(), normal: this.nrm.view(), color: this.col.view(), aInfo: this.inf.view() },
      index: this.idx.view(),
      bounds: [...this.min, ...this.max],
      triangles: this.idx.n / 3,
    };
  }
}

/** How far the light of a lit sign reaches over the wall round it, metres. */
export const GLOW_EDGE = 0.5;

export class GlyphWriter {
  /** @param {import('./glyphs.js').AtlasMetrics} metrics */
  constructor(metrics) {
    this.m = metrics;
    this.pos = new Grow(Float32Array, 2048 * 3);
    this.rgt = new Grow(Float32Array, 2048 * 3);
    this.up = new Grow(Float32Array, 2048 * 3);
    this.cell = new Grow(Float32Array, 2048);
    this.col = new Grow(Uint8Array, 2048 * 4);
    this.inf = new Grow(Uint8Array, 2048 * 4);
    this.count = 0;
    /** Fade class added to the visibility byte as `8 * fadeClass` (see BodyWriter). */
    this.fadeClass = 0;
    this.hb = [0, 0];
    this.min = [Infinity, Infinity, Infinity];
    this.max = [-Infinity, -Infinity, -Infinity];
  }
  /** The hours of the shop whose letters follow (see `BodyWriter.hours`); null ends it. */
  hours(code) {
    this.hb = hoursBits(code);
    return this;
  }
  /**
   * One glyph quad in world vectors.
   * @param {number} cell @param {number[]} P corner @param {number[]} R right edge @param {number[]} U up edge
   * @param {number[]} col sRGB bytes (+ optional alpha) @param {number[]} info mode, lit, bias byte, vis
   */
  quad(cell, P, R, U, col, info) {
    this.pos.ensure(3);
    this.rgt.ensure(3);
    this.up.ensure(3);
    this.cell.ensure(1);
    this.col.ensure(4);
    this.inf.ensure(4);
    for (let q = 0; q < 3; q++) {
      this.pos.a[this.pos.n++] = P[q];
      this.rgt.a[this.rgt.n++] = R[q];
      this.up.a[this.up.n++] = U[q];
      const lo = Math.min(P[q], P[q] + R[q] + U[q]);
      const hi = Math.max(P[q], P[q] + R[q] + U[q]);
      if (lo < this.min[q]) this.min[q] = lo;
      if (hi > this.max[q]) this.max[q] = hi;
    }
    this.cell.a[this.cell.n++] = cell;
    this.col.a[this.col.n++] = col[0];
    this.col.a[this.col.n++] = col[1];
    this.col.a[this.col.n++] = col[2];
    this.col.a[this.col.n++] = col.length > 3 ? col[3] : 255;
    this.inf.a[this.inf.n++] = info[0] || 0;
    this.inf.a[this.inf.n++] = (info[1] || 0) + this.hb[0];
    this.inf.a[this.inf.n++] = info[2] === undefined ? 128 : info[2];
    this.inf.a[this.inf.n++] = (info[3] || 0) + 8 * this.fadeClass + this.hb[1];
    this.count++;
  }
  /**
   * Set a laid-out line in a frame.
   * @param {Frame} f
   * @param {import('./text.js').LineLayout} line
   * @param {number} a pen start along r
   * @param {number} b baseline along u
   * @param {number} c depth along n
   * @param {Object} s style: `col` (sRGB bytes), `mode`, `lit`, `bias` (SDF bias in 1/256, + makes bolder),
   *   `vis`, `shear` (italic slant, a per b), `layers` (volumetric letters: count of layers back to `depth`),
   *   `depth`, `side` (sRGB of the side layers)
   */
  line(f, line, a, b, c, s) {
    const m = this.m;
    const em = line.em;
    const w = m.cellEm * em * line.sx;
    const h = m.cellEm * em;
    const R = f.d(w, 0, 0);
    const shear = s.shear || 0;
    const U = f.d(shear * h, h, 0);
    const info = [s.mode || 0, s.lit || 0, 128 + (s.bias || 0), s.vis || 0];
    const layers = s.layers || 1;
    for (let g = 0; g < line.cells.length; g++) {
      const a0 = a + line.xs[g] - m.ox * em * line.sx - shear * m.oy * em;
      const b0 = b - m.oy * em;
      for (let L = layers - 1; L >= 0; L--) {
        const cc = layers > 1 ? c - ((s.depth || 0) * L) / (layers - 1) : c;
        const P = f.p(a0, b0, cc);
        if (L === 0) this.quad(line.cells[g], P, R, U, s.col, info);
        else this.quad(line.cells[g], P, R, U, s.side || s.col, [MODE.SIDE, s.lit === LIT.HALO ? 0 : s.lit || 0, info[2] + 4, info[3]]);
      }
    }
  }
  /**
   * The light of a lit sign on the wall round it: a rectangle of the frame plane that fades out over `GLOW_EDGE`.
   * @param {Frame} f @param {number} a0 @param {number} a1 @param {number} b0 @param {number} b1 the sign itself
   * @param {number} c depth along n @param {number[]} col sRGB bytes (+ alpha: how strong)
   */
  glow(f, a0, a1, b0, b1, c, col) {
    const g = GLOW_EDGE;
    this.quad(0, f.p(a0 - g, b0 - g, c), f.d(a1 - a0 + 2 * g, 0, 0), f.d(0, b1 - b0 + 2 * g, 0), col, [MODE.GLOW, LIT.HALO, 128, 0]);
  }
  /** One pictogram (icon cell) with its lower left pen corner at (a, b), `size` em in metres. */
  icon(f, cell, a, b, c, size, s) {
    const m = this.m;
    const w = m.cellEm * size;
    this.quad(cell, f.p(a - m.ox * size, b - m.oy * size, c), f.d(w, 0, 0), f.d(0, w, 0), s.col, [s.mode || 0, s.lit || 0, 128 + (s.bias || 0), s.vis || 0]);
  }
  /**
   * A line set along a circular arc in the frame plane (letters upright towards the centre): the bottom arc of a
   * lantern panel (street.md 3.3).
   * @param {number} ca @param {number} cb centre of the arc @param {number} rad radius of the baseline
   */
  arc(f, line, ca, cb, c, rad, s) {
    const m = this.m;
    const em = line.em;
    const w = m.cellEm * em * line.sx;
    const h = m.cellEm * em;
    const info = [s.mode || 0, s.lit || 0, 128 + (s.bias || 0), s.vis || 0];
    const total = line.w;
    for (let g = 0; g < line.cells.length; g++) {
      // angle of the glyph's pen position, 0 straight down, increasing to the reader's right
      const x = line.xs[g] - total / 2;
      const phi = x / rad;
      const tr = [Math.cos(phi), Math.sin(phi)]; // tangent (a, b)
      const up = [-Math.sin(phi), Math.cos(phi)]; // towards the centre
      const pa = ca + rad * Math.sin(phi);
      const pb = cb - rad * Math.cos(phi);
      const a0 = pa - tr[0] * m.ox * em * line.sx - up[0] * m.oy * em;
      const b0 = pb - tr[1] * m.ox * em * line.sx - up[1] * m.oy * em;
      this.quad(line.cells[g], f.p(a0, b0, c), f.d(tr[0] * w, tr[1] * w, 0), f.d(up[0] * h, up[1] * h, 0), s.col, info);
    }
  }
  /** @returns {Object|null} */
  /** Append every glyph another glyph writer wrote (after the glyphs of this one). */
  append(o) {
    this.pos.push(o.pos);
    this.rgt.push(o.rgt);
    this.up.push(o.up);
    this.cell.push(o.cell);
    this.col.push(o.col);
    this.inf.push(o.inf);
    this.count += o.count;
    for (let q = 0; q < 3; q++) {
      this.min[q] = Math.min(this.min[q], o.min[q]);
      this.max[q] = Math.max(this.max[q], o.max[q]);
    }
    return this;
  }
  data() {
    if (!this.count) return null;
    return {
      count: this.count,
      iPos: this.pos.view(),
      iRight: this.rgt.view(),
      iUp: this.up.view(),
      iCell: this.cell.view(),
      iColor: this.col.view(),
      iInfo: this.inf.view(),
      bounds: [...this.min, ...this.max],
    };
  }
}

/** sRGB bytes of `#rrggbb`. */
export function hex(h) {
  const v = parseInt(String(h).slice(1, 7), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
/** Colour scaled (darker below 1). */
export function shade(c, k) {
  return [Math.min(255, Math.round(c[0] * k)), Math.min(255, Math.round(c[1] * k)), Math.min(255, Math.round(c[2] * k))];
}
/** Relative luminance of sRGB bytes, 0..255. */
export function lum(c) {
  return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
}
