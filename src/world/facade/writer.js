/**
 * Vertex writer of the facade builders (DOM-free): quads, boxes and extruded profiles in the frame of a wall.
 *
 * The frame of a wall segment: `u` metres along the wall (left to right when seen from outside), `v` metres
 * above the wall base, `w` metres out of the wall plane. The writer turns frame coordinates into tile-local
 * world coordinates (x east, y up, z south) and fills every vertex attribute from its current state.
 *
 * ## Vertex attributes of the building meshes (all levels of detail)
 *
 * - `position` Float32 x3, tile-local metres;
 * - `normal` Int8 x3, normalised;
 * - `color` Uint8 x3, normalised, linear: base colour of the surface (shading of recesses is baked in);
 * - `uv` Float32 x2: local coordinates of the surface, see the surface codes below;
 * - `aSurf` Uint8 x4: `x` surface code, `y` levels (codes 0..3) or wall material `MAT_*` (codes 16+),
 *   `z` wall flags (1 PARTY, 2 STREET, 4 PASSAGE, 8 no windows, 64 floodlit at night, 128 a Neva front lit after
 *   01:00 in the navigation season) + frame colour index * 16 (0..3),
 *   `w` style class index 1..14 + era index * 16;
 * - `aSeed` Float32: per-building random number, a multiple of 1/1024 (hash `floor(aSeed * 1024.0 + 0.5)`);
 * - `aTrim` Uint8 x4, normalised, linear: `rgb` second colour (the relief colour of the house), `a` condition
 *   (0 fresh .. 1 tired);
 * - `aCell` Uint8 x4 and `aWin` Uint8 x4: per-surface parameters, see below.
 *
 * (The former `aWall` attribute is gone: nothing read it. Metres along and up a wall are in `uv` on the plain
 * surfaces; the shader takes everything else from the world position.)
 *
 * ## Surface codes (`aSurf.x`); the facade system owns 16..63, the roof system 64..127
 *
 * | code | surface | uv | aCell | aWin |
 * |---|---|---|---|---|
 * | 0 `SURF_WALL` | whole wall at mid: windows drawn by the shader | cell coordinate, floor coordinate | window width / cell * 255, sill / floor * 255, head / floor * 255, segment hash | first floor index, shape + lit * 4 + treatment * 16 (+ 128 office hours), glazing, number of cells |
 * | 1 `SURF_ROOF` | roof | metres along the eaves, up the slope | | |
 * | 2 `SURF_UNDERSIDE` | bottom of a raised volume | | | |
 * | 3 `SURF_GABLE` | wall above the eaves | metres | | |
 * | 16 `SURF_PANEL` | one floor of a wall, windows drawn by the shader | cell coordinate, metres above the panel bottom | window width / cell * 255, sill in 4 cm, head in 4 cm, segment hash | floor index, shape + lit * 4 + treatment * 16 (+ 128 office hours), glazing + flags * 8, cell width in 2 cm |
 * | 17 `SURF_WINDOW` | glass and frame of one window | 0..1 | width in 2 cm, height in 4 cm, cell index, segment hash | floor index (a shop: its tenant 1..255, 0 unknown), shape + lit * 4 + treatment * 16 (+ 128 office hours), glazing + flags * 8, arch rise in 2 cm (a shop: trade of trades.js + place in the tenant's row * 16) |
 * | 18 `SURF_TRIM` | plaster ornament | metres | pattern `TRIM_*` | |
 * | 19 `SURF_STONE` | plinth, steps, stone balconies | metres | stone kind, height of a plinth in 2 cm (0 unknown) | |
 * | 20 `SURF_PLAIN` | wall without windows | metres | relief level, for the streaks of the rain (emit.js `wear`): start along the wall modulo 5.12 m in 2 cm, width in 2 cm, top modulo 10.24 m in 4 cm, bits | sill of the window beside it like the top |
 * | 21 `SURF_IRON` | railings, grilles, gates (cut out by the shader) | metres | pattern | |
 * | 22 `SURF_DOOR` | door or gate leaf | 0..1 | variant, width in 2 cm, height in 4 cm, hash | a shop door: tenant, lit * 4, 0, trade + place * 16 as code 17 |
 * | 23 `SURF_METAL` | sheet metal: flashings, canopies, bay roofs | metres | | |
 * | 24 `SURF_CUT` | wall piece with the arched head of an opening cut out | 0..1 over the head | shape, archivolt, width in 2 cm, rise in 2 cm | |
 * | 25 `SURF_SHEET` | sheet steel: doors, louvres, shutters, garage doors, glass blocks, nets, AC fronts (modern/consts.js) | 0..1 | pattern `SHEET_*`, marks `MARK_*`, width in 2 cm, height in 4 cm | hash |
 *
 * Wall materials (`aSurf.y` of 16, 20, 24): 0..15 in styles.js `MAT_*`, 16..23 the modern finishes of
 * modern/consts.js (panels, tiles, aggregate, cassettes, stone slabs, sandwich, render, granite).
 */
import { MeshBuf } from '../geom/meshbuf.js';

export const SURF_WALL = 0;
export const SURF_ROOF = 1;
export const SURF_UNDERSIDE = 2;
export const SURF_GABLE = 3;
export const SURF_PANEL = 16;
export const SURF_WINDOW = 17;
export const SURF_TRIM = 18;
export const SURF_STONE = 19;
export const SURF_PLAIN = 20;
export const SURF_IRON = 21;
export const SURF_DOOR = 22;
export const SURF_METAL = 23;
export const SURF_CUT = 24;

/** Patterns of `SURF_TRIM` (`aCell.x`). */
export const TRIM_PLAIN = 0;
export const TRIM_DENTILS = 1;
export const TRIM_MOULD = 2;
export const TRIM_BALUSTERS = 3;
export const TRIM_FLUTES = 4;
export const TRIM_RUST = 5;
export const TRIM_PANEL = 6;

const BASE_LAYOUT = {
  position: [Float32Array, 3],
  normal: [Int8Array, 3],
  color: [Uint8Array, 3],
  uv: [Float32Array, 2],
  aSurf: [Uint8Array, 4],
  aSeed: [Float32Array, 1],
  aTrim: [Uint8Array, 4],
  aCell: [Uint8Array, 4],
  aWin: [Uint8Array, 4],
};
export const FACADE_LAYOUT = BASE_LAYOUT;

/** Item sizes and integer normalisation of the attributes, for `geometryFromMeshData`. */
export const FACADE_ITEM_SIZES = { aTrim: 4, aCell: 4, aWin: 4 };
export const FACADE_NORMALIZED = { aTrim: true };

const q8 = (v) => {
  const r = Math.round(v * 127);
  return r < -127 ? -127 : r > 127 ? 127 : r;
};
const b8 = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

export class FacadeWriter {
  constructor() {
    this.layout = FACADE_LAYOUT;
    /** Current target buffer. @type {MeshBuf} */
    this.mb = null;
    // frame
    this.ax = 0;
    this.az = 0;
    this.tx = 1;
    this.tz = 0;
    this.nx = 0;
    this.nz = 1;
    this.y0 = 0;
    this.L = 0;
    this.H = 0;
    /** Added to every `w`: how far the current stretch of wall stands out (risalits). */
    this.wOff = 0;
    // state
    this.s0 = 0;
    this.s1 = 0;
    this.s2 = 0;
    this.s3 = 0;
    this.cr = 255;
    this.cg = 255;
    this.cb = 255;
    this.tr = 255;
    this.tg = 255;
    this.tb = 255;
    this.ta = 0;
    this.c0 = 0;
    this.c1 = 0;
    this.c2 = 0;
    this.c3 = 0;
    this.w0 = 0;
    this.w1 = 0;
    this.w2 = 0;
    this.w3 = 0;
    this.seed = 0;
    this.flagBits = 0;
  }

  /** A new buffer in this writer's layout. */
  buffer(capacity = 4096) {
    return new MeshBuf(this.layout, capacity);
  }

  /** Write into `mb` from now on. */
  target(mb) {
    this.mb = mb;
    return this;
  }

  /** Per volume: seed, style word, second colour and condition, wall flags written to `aSurf.z`. */
  volume(seedAttr, surfW, trim, cond) {
    this.seed = seedAttr;
    this.s3 = surfW;
    this.tr = trim[0];
    this.tg = trim[1];
    this.tb = trim[2];
    this.ta = b8(cond * 255);
  }

  /**
   * Frame of a wall: start point in plan metres, unit direction in plan, wall base, length and height.
   */
  frame(ax, ay, tx, ty, base, L, H) {
    this.ax = ax;
    this.az = -ay;
    this.tx = tx;
    this.tz = -ty;
    this.nx = ty;
    this.nz = tx;
    this.y0 = base;
    this.L = L;
    this.H = H;
    this.wOff = 0;
  }

  /** Surface code, `aSurf.y`, and the high bits of `aSurf.z` (the wall flags stay). */
  surf(code, y = 0, zHigh = 0) {
    this.s0 = code;
    this.s1 = y;
    this.s2 = (this.flagBits & 15) | (zHigh << 4) | (this.flagBits & 192);
    return this;
  }

  /** Base colour: linear bytes, times a shade factor. */
  col(c, shade = 1) {
    this.cr = b8(c[0] * shade);
    this.cg = b8(c[1] * shade);
    this.cb = b8(c[2] * shade);
    return this;
  }

  cell(a = 0, b = 0, c = 0, d = 0) {
    this.c0 = b8(a);
    this.c1 = b8(b);
    this.c2 = b8(c);
    this.c3 = b8(d);
    return this;
  }

  win(a = 0, b = 0, c = 0, d = 0) {
    this.w0 = b8(a);
    this.w1 = b8(b);
    this.w2 = b8(c);
    this.w3 = b8(d);
    return this;
  }

  /** One vertex at frame coordinates with a frame-space normal and uv; returns its index. */
  vert(u, v, w, nu, nv, nw, s, t) {
    const mb = this.mb;
    const i = mb.vertex();
    const a = mb.a;
    w += this.wOff;
    const p = i * 3;
    a.position[p] = this.ax + this.tx * u + this.nx * w;
    a.position[p + 1] = this.y0 + v;
    a.position[p + 2] = this.az + this.tz * u + this.nz * w;
    a.normal[p] = q8(this.tx * nu + this.nx * nw);
    a.normal[p + 1] = q8(nv);
    a.normal[p + 2] = q8(this.tz * nu + this.nz * nw);
    a.color[p] = this.cr;
    a.color[p + 1] = this.cg;
    a.color[p + 2] = this.cb;
    a.uv[i * 2] = s;
    a.uv[i * 2 + 1] = t;
    const q = i * 4;
    a.aSurf[q] = this.s0;
    a.aSurf[q + 1] = this.s1;
    a.aSurf[q + 2] = this.s2;
    a.aSurf[q + 3] = this.s3;
    a.aSeed[i] = this.seed;
    a.aTrim[q] = this.tr;
    a.aTrim[q + 1] = this.tg;
    a.aTrim[q + 2] = this.tb;
    a.aTrim[q + 3] = this.ta;
    a.aCell[q] = this.c0;
    a.aCell[q + 1] = this.c1;
    a.aCell[q + 2] = this.c2;
    a.aCell[q + 3] = this.c3;
    a.aWin[q] = this.w0;
    a.aWin[q + 1] = this.w1;
    a.aWin[q + 2] = this.w2;
    a.aWin[q + 3] = this.w3;
    return i;
  }

  /** Wall-parallel quad facing out, uv in metres (or the given uv rectangle). */
  face(u0, v0, u1, v1, w = 0, s0, t0, s1, t1) {
    if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return;
    if (s0 === undefined) {
      s0 = u0;
      t0 = v0;
      s1 = u1;
      t1 = v1;
    }
    const a = this.vert(u0, v0, w, 0, 0, 1, s0, t0);
    const b = this.vert(u1, v0, w, 0, 0, 1, s1, t0);
    const c = this.vert(u1, v1, w, 0, 0, 1, s1, t1);
    const d = this.vert(u0, v1, w, 0, 0, 1, s0, t1);
    this.mb.quad(a, b, c, d);
  }

  /** Quad through four frame points (counter-clockwise seen from the side of the normal), uv = given pairs. */
  quad(p, n, uv) {
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    const nu = n[0] / l;
    const nv = n[1] / l;
    const nw = n[2] / l;
    const a = this.vert(p[0], p[1], p[2], nu, nv, nw, uv ? uv[0] : p[0], uv ? uv[1] : p[1]);
    const b = this.vert(p[3], p[4], p[5], nu, nv, nw, uv ? uv[2] : p[3], uv ? uv[3] : p[4]);
    const c = this.vert(p[6], p[7], p[8], nu, nv, nw, uv ? uv[4] : p[6], uv ? uv[5] : p[7]);
    const d = this.vert(p[9], p[10], p[11], nu, nv, nw, uv ? uv[6] : p[9], uv ? uv[7] : p[10]);
    this.mb.quad(a, b, c, d);
  }

  /** Triangle through three frame points (counter-clockwise seen from the side of the normal). Side faces
   * (normal along u) take uv = (w, v), everything else (u, v). */
  tri(p, n) {
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    const s = Math.abs(n[0]) > 0.9 * l ? 2 : 0;
    const a = this.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, p[s], p[1]);
    const b = this.vert(p[3], p[4], p[5], n[0] / l, n[1] / l, n[2] / l, p[3 + s], p[4]);
    const c = this.vert(p[6], p[7], p[8], n[0] / l, n[1] / l, n[2] / l, p[6 + s], p[7]);
    this.mb.tri(a, b, c);
  }

  /** Side face at `u`, from `w0` to `w1`, facing -u (`dir` -1) or +u (`dir` 1). */
  side(u, v0, v1, w0, w1, dir) {
    if (v1 - v0 < 1e-4 || Math.abs(w1 - w0) < 1e-4) return;
    const lo = Math.min(w0, w1);
    const hi = Math.max(w0, w1);
    if (dir < 0) this.quad([u, v0, lo, u, v0, hi, u, v1, hi, u, v1, lo], [-1, 0, 0], [lo, v0, hi, v0, hi, v1, lo, v1]);
    else this.quad([u, v0, hi, u, v0, lo, u, v1, lo, u, v1, hi], [1, 0, 0], [hi, v0, lo, v0, lo, v1, hi, v1]);
  }

  /** Horizontal face at `v` between `w0` and `w1`, facing up (`dir` 1) or down (`dir` -1). */
  flat(u0, u1, v, w0, w1, dir) {
    if (u1 - u0 < 1e-4 || Math.abs(w1 - w0) < 1e-4) return;
    const lo = Math.min(w0, w1);
    const hi = Math.max(w0, w1);
    if (dir > 0) this.quad([u0, v, hi, u1, v, hi, u1, v, lo, u0, v, lo], [0, 1, 0], [u0, hi, u1, hi, u1, lo, u0, lo]);
    else this.quad([u0, v, lo, u1, v, lo, u1, v, hi, u0, v, hi], [0, -1, 0], [u0, lo, u1, lo, u1, hi, u0, hi]);
  }

  /**
   * Box standing on the wall from `w0` to `w1`. `mask` bits: 1 front, 2 left, 4 right, 8 top, 16 bottom.
   * Sides and the bottom are written a little darker than the current colour (cheap ambient occlusion).
   */
  box(u0, u1, v0, v1, w0, w1, mask = 31) {
    const r = this.cr;
    const g = this.cg;
    const b = this.cb;
    if (mask & 1) this.face(u0, v0, u1, v1, w1);
    if (mask & 8) this.flat(u0, u1, v1, w0, w1, 1);
    if (mask & 22) {
      this.cr = (r * 0.82) | 0;
      this.cg = (g * 0.82) | 0;
      this.cb = (b * 0.82) | 0;
      if (mask & 2) this.side(u0, v0, v1, w0, w1, -1);
      if (mask & 4) this.side(u1, v0, v1, w0, w1, 1);
      if (mask & 16) {
        this.cr = (r * 0.7) | 0;
        this.cg = (g * 0.7) | 0;
        this.cb = (b * 0.7) | 0;
        this.flat(u0, u1, v0, w0, w1, -1);
      }
      this.cr = r;
      this.cg = g;
      this.cb = b;
    }
  }

  /**
   * Extrude a profile along the wall from `u0` to `u1`.
   * @param {number[]} prof pairs `(w, v)` from the bottom of the moulding up; `v` must not decrease
   * @param {number} m0 mitre at the start: the profile point at depth `w` starts at `u0 - w * m0` (tan of half the
   *   turn of the wall: positive at an outer corner). NaN = square end with a cap
   * @param {number} m1 mitre at the end
   * @param {number} [shadeUnder] shade of faces that look down
   */
  extrude(prof, u0, u1, m0, m1, shadeUnder = 0.72) {
    const cap0 = !(m0 === m0);
    const cap1 = !(m1 === m1);
    const k0 = cap0 ? 0 : m0;
    const k1 = cap1 ? 0 : m1;
    const r = this.cr;
    const g = this.cg;
    const b = this.cb;
    const n = prof.length >> 1;
    for (let i = 0; i + 1 < n; i++) {
      const wa = prof[2 * i];
      const va = prof[2 * i + 1];
      const wb = prof[2 * i + 2];
      const vb = prof[2 * i + 3];
      const dw = wb - wa;
      const dv = vb - va;
      const l = Math.hypot(dw, dv);
      if (l < 1e-5) continue;
      const nw = dv / l;
      const nv = -dw / l;
      const sh = nv < -0.3 ? shadeUnder : nv > 0.3 ? 1.04 : 1;
      this.cr = b8(r * sh);
      this.cg = b8(g * sh);
      this.cb = b8(b * sh);
      const a0 = u0 - wa * k0;
      const a1 = u1 + wa * k1;
      const b0 = u0 - wb * k0;
      const b1 = u1 + wb * k1;
      if (a1 - a0 < 1e-3 && b1 - b0 < 1e-3) continue;
      // Mitred ends that meet at one edge leave a triangle.
      if (a1 - a0 < 1e-3) {
        const A = this.vert((a0 + a1) / 2, va, wa, 0, nv, nw, (a0 + a1) / 2, va);
        this.mb.tri(A, this.vert(b1, vb, wb, 0, nv, nw, b1, va + l), this.vert(b0, vb, wb, 0, nv, nw, b0, va + l));
        continue;
      }
      if (b1 - b0 < 1e-3) {
        const C = this.vert((b0 + b1) / 2, vb, wb, 0, nv, nw, (b0 + b1) / 2, va + l);
        this.mb.tri(this.vert(a0, va, wa, 0, nv, nw, a0, va), this.vert(a1, va, wa, 0, nv, nw, a1, va), C);
        continue;
      }
      const A = this.vert(a0, va, wa, 0, nv, nw, a0, va);
      const Bv = this.vert(a1, va, wa, 0, nv, nw, a1, va);
      const C = this.vert(b1, vb, wb, 0, nv, nw, b1, va + l);
      const D = this.vert(b0, vb, wb, 0, nv, nw, b0, va + l);
      this.mb.quad(A, Bv, C, D);
    }
    this.cr = b8(r * 0.85);
    this.cg = b8(g * 0.85);
    this.cb = b8(b * 0.85);
    for (let e = 0; e < 2; e++) {
      if (e === 0 ? !cap0 : !cap1) continue;
      const u = e === 0 ? u0 : u1;
      for (let i = 0; i + 1 < n; i++) {
        const wa = prof[2 * i];
        const va = prof[2 * i + 1];
        const wb = prof[2 * i + 2];
        const vb = prof[2 * i + 3];
        if (vb - va < 1e-4 || (wa < 1e-4 && wb < 1e-4)) continue;
        // A profile point on the wall plane turns the quad into a triangle: never write a zero-area half.
        if (wa < 1e-4) {
          if (e === 0) this.tri([u, va, 0, u, vb, wb, u, vb, 0], [-1, 0, 0]);
          else this.tri([u, va, 0, u, vb, 0, u, vb, wb], [1, 0, 0]);
        } else if (wb < 1e-4) {
          if (e === 0) this.tri([u, va, 0, u, va, wa, u, vb, 0], [-1, 0, 0]);
          else this.tri([u, va, wa, u, va, 0, u, vb, 0], [1, 0, 0]);
        } else if (e === 0) this.quad([u, va, 0, u, va, wa, u, vb, wb, u, vb, 0], [-1, 0, 0], [0, va, wa, va, wb, vb, 0, vb]);
        else this.quad([u, va, wa, u, va, 0, u, vb, 0, u, vb, wb], [1, 0, 0], [wa, va, 0, va, 0, vb, wb, vb]);
      }
    }
    this.cr = r;
    this.cg = g;
    this.cb = b;
  }
}

/**
 * Tessellate a rectangle of wall around rectangular openings: piers between the openings, a piece under and a
 * piece over each. Openings must not overlap and are clipped to the rectangle.
 * @param {number} x0 @param {number} x1 @param {number} ya @param {number} yb the rectangle
 * @param {Array<{x0: number, x1: number, y0: number, y1: number}>} openings sorted by `x0`
 * @param {(xa: number, xb: number, y0: number, y1: number) => void} paint called for every wall piece
 */
export function wallAround(x0, x1, ya, yb, openings, paint) {
  let x = x0;
  for (const o of openings) {
    const oa = Math.max(o.x0, x);
    const ob = Math.min(o.x1, x1);
    if (ob - oa < 1e-3) continue;
    if (oa - x > 1e-3) paint(x, oa, ya, yb);
    const y0 = Math.max(ya, Math.min(yb, o.y0));
    const y1 = Math.max(ya, Math.min(yb, o.y1));
    if (y0 - ya > 1e-3) paint(oa, ob, ya, y0);
    if (yb - y1 > 1e-3) paint(oa, ob, y1, yb);
    x = ob;
  }
  if (x1 - x > 1e-3) paint(x, x1, ya, yb);
}
