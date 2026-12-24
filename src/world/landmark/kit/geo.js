/**
 * `Geo`: the geometry accumulator every kit function writes into (DOM-free, runs in a worker and in node).
 *
 * Model space: **+x right, +y up, +z towards the viewer who stands in front of the main facade**, metres.
 * Triangles are counter-clockwise seen from outside. A `Geo` carries
 * - a transform stack (`push`, `pop`, `at`, `rotY`, ... : everything emitted afterwards is transformed),
 * - a current material (`mat`), written into the vertex attributes,
 * - the level of detail it is being built for (`lod`, `near` / `mid` / `far` flags, `quality`),
 * - a second, hidden `Geo` for text quads (`texts`) and the list of text / clock items the main thread draws.
 *
 * Vertex layout of the result (`finish()`), 32 bytes per vertex:
 * - `position` Float32 x3, `normal` Int8 x3 (normalised), `uv` Float32 x2 (metres along / up for shader
 *   detail; 0..1 around for flutes and ribs; atlas coordinates on text quads),
 * - `aCol` Uint8 x4 normalised: sRGB albedo, a = ambient occlusion (1 = open),
 * - `aMat` Uint8 x4: material kind, pattern, pattern parameter, aux (flood weight; on glass the lit seed).
 * The glass of a window uses `uv`, the colour and the pattern to tell the shader its place in the window: glazing.js.
 */
import earcut from 'earcut';
import { hash32 } from '../../../core/rng.js';
import { KIND, PATTERN } from '../mats.js';
import { GLASS_USE, PANE, PANE_W, PANE_H, PANE_MIN, PANE_MAX, paneBytes } from '../glazing.js';

const DEG = Math.PI / 180;

/** Level names, most detailed first. */
export const LODS = ['near', 'mid', 'far'];

const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** What hangs behind the glass of the model being built (`GLASS_USE`): build.js sets it before every build. */
let modelGlass = GLASS_USE.room;
export function setModelGlass(use) {
  modelGlass = use;
}

function mul(a, b) {
  // (3x4) a * b, both affine
  return [
    a[0] * b[0] + a[1] * b[4] + a[2] * b[8],
    a[0] * b[1] + a[1] * b[5] + a[2] * b[9],
    a[0] * b[2] + a[1] * b[6] + a[2] * b[10],
    a[0] * b[3] + a[1] * b[7] + a[2] * b[11] + a[3],
    a[4] * b[0] + a[5] * b[4] + a[6] * b[8],
    a[4] * b[1] + a[5] * b[5] + a[6] * b[9],
    a[4] * b[2] + a[5] * b[6] + a[6] * b[10],
    a[4] * b[3] + a[5] * b[7] + a[6] * b[11] + a[7],
    a[8] * b[0] + a[9] * b[4] + a[10] * b[8],
    a[8] * b[1] + a[9] * b[5] + a[10] * b[9],
    a[8] * b[2] + a[9] * b[6] + a[10] * b[10],
    a[8] * b[3] + a[9] * b[7] + a[10] * b[11] + a[11],
  ];
}

/** Cofactor matrix of the linear part: transforms normals (up to scale); its sign tells mirroring. */
function cofactor(m) {
  const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
  const n = [e * i - f * h, f * g - d * i, d * h - e * g, c * h - b * i, a * i - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d];
  const det = a * n[0] + b * n[1] + c * n[2];
  return { n, det };
}

export class Geo {
  /**
   * @param {Object} [opts]
   * @param {'near'|'mid'|'far'} [opts.lod]
   * @param {number} [opts.quality] tessellation factor, 1 = the "high" preset
   * @param {number} [opts.seed] seed of the per-window random numbers
   */
  constructor(opts = {}) {
    this.cap = opts.capacity || 2048;
    this.pos = new Float32Array(this.cap * 3);
    this.nrm = new Float32Array(this.cap * 3);
    this.uvs = new Float32Array(this.cap * 2);
    this.col = new Uint8Array(this.cap * 4);
    this.mt = new Uint8Array(this.cap * 4);
    this.idx = new Uint32Array(this.cap * 3);
    /** Vertices written. */
    this.nv = 0;
    /** Indices written. */
    this.ni = 0;
    this.m = IDENT.slice();
    this.nm = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    this.flip = false;
    this.rigid = true;
    this.stack = [];
    // current material: kind, pattern, param, aux, r, g, b, ao
    this.cur = [0, 0, 0, 128, 200, 200, 200, 255];
    this.quality = opts.quality > 0 ? opts.quality : 1;
    this.seed = opts.seed >>> 0 || 1;
    this._stamps = 0;
    this._panes = 0;
    /** What hangs behind the glass that follows (`GLASS_USE`; `glass()` changes it). */
    this.glassUse = modelGlass;
    /** Inside a part: probability (0..255) that pane number i is lit. */
    this.paneP = new Uint8Array(256);
    /** Text and clock items for the main thread (see kit/text.js). */
    this.items = opts.items || [];
    /** Geometry of the text quads (a `Geo` sharing `items`), created on first use. @type {Geo|null} */
    this.texts = null;
    this.setLod(opts.lod || 'near');
  }

  /** Switch the level of detail the following calls build for (use `withLod`). */
  setLod(lod) {
    /** `'near' | 'mid' | 'far'` */
    this.lod = lod;
    /** 0 near, 1 mid, 2 far. */
    this.L = Math.max(0, LODS.indexOf(lod));
    this.near = this.L === 0;
    this.mid = this.L === 1;
    this.far = this.L === 2;
    return this;
  }

  /**
   * Run `fn` with another level of detail: `g.withLod('mid', () => g.figure({...}))` puts a cheap statue on a
   * roof nobody walks on. Never raises the detail above the level being built.
   */
  withLod(lod, fn) {
    const prev = this.lod;
    const want = Math.max(this.L, LODS.indexOf(lod));
    this.setLod(LODS[want]);
    try {
      fn(this);
    } finally {
      this.setLod(prev);
    }
    return this;
  }

  /**
   * Segment count for the level being built: `seg(24)` gives 24 near, 12 mid, 6 far, scaled by the quality
   * setting; never below `min` (default 3). Pass explicit values to override: `seg(24, 10, 5)`.
   */
  seg(near, mid, far, min = 3) {
    let n = this.L === 0 ? near * this.quality : this.L === 1 ? (mid !== undefined ? mid : near / 2) : far !== undefined ? far : near / 4;
    n = Math.round(n);
    return n < min ? min : n;
  }

  /** Triangles written so far. */
  get tris() {
    return this.ni / 3 + (this.texts ? this.texts.ni / 3 : 0);
  }

  /* ---------------------------------------------------------------------------------- transform stack */

  /** Save transform and material. */
  push() {
    this.stack.push({ m: this.m, nm: this.nm, flip: this.flip, rigid: this.rigid, cur: this.cur.slice() });
    return this;
  }

  /** Restore what the matching `push` saved. */
  pop() {
    const s = this.stack.pop();
    if (s) {
      this.m = s.m;
      this.nm = s.nm;
      this.flip = s.flip;
      this.rigid = s.rigid;
      this.cur = s.cur;
    }
    return this;
  }

  /** `push`, run `fn(g)`, `pop`. */
  with(fn) {
    this.push();
    try {
      fn(this);
    } finally {
      this.pop();
    }
    return this;
  }

  _apply(b, rigid) {
    this.m = mul(this.m, b);
    const c = cofactor(this.m);
    this.nm = c.n;
    this.flip = c.det < 0;
    if (!rigid) this.rigid = false;
    return this;
  }

  /** Translate. */
  at(x = 0, y = 0, z = 0) {
    return this._apply([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z], true);
  }

  /** Rotate about +y, degrees; positive turns +z towards +x (a model facing +z then faces right). */
  rotY(deg) {
    const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
    return this._apply([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0], true);
  }

  /** Rotate about +x, degrees; positive tips +y towards +z (leans forward). */
  rotX(deg) {
    const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
    return this._apply([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0], true);
  }

  /** Rotate about +z, degrees; positive turns +x towards +y (counter-clockwise seen from the front). */
  rotZ(deg) {
    const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
    return this._apply([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0], true);
  }

  /** Scale (non-uniform allowed: normals stay correct). */
  scale(sx, sy = sx, sz = sx) {
    return this._apply([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0], sx === sy && sy === sz && sx > 0);
  }

  /** Mirror in the plane x = 0 (for the second half of a symmetric model). */
  mirrorX() {
    return this._apply([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], true);
  }

  /** Mirror in the plane z = 0. */
  mirrorZ() {
    return this._apply([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0], true);
  }

  /** Rotate so that local +y points along the given direction (for capsules, limbs, poles). */
  aim(dx, dy, dz) {
    const l = Math.hypot(dx, dy, dz) || 1;
    const yx = dx / l, yy = dy / l, yz = dz / l;
    // any vector not parallel to y'
    let ax = 0, ay = 0, az = 1;
    if (Math.abs(yz) > 0.9) {
      ax = 1;
      az = 0;
    }
    // x' = a x y' ... build an orthonormal frame (x', y', z') with z' = x' cross y'
    let xx = ay * yz - az * yy, xy = az * yx - ax * yz, xz = ax * yy - ay * yx;
    const xl = Math.hypot(xx, xy, xz) || 1;
    xx /= xl;
    xy /= xl;
    xz /= xl;
    const zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
    return this._apply([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0], true);
  }

  /** Transform a model-space point of the current frame to the root frame. */
  point(x, y, z) {
    const m = this.m;
    return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
  }

  /**
   * The inverse of `point`: express a root-frame point in the current frame (or in the frame whose matrix `m`
   * was saved earlier from `g.m`).
   */
  local(p, m = this.m) {
    const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g2 = m[8], h = m[9], i = m[10];
    const A = e * i - f * h, B = f * g2 - d * i, C = d * h - e * g2;
    const det = a * A + b * B + c * C || 1;
    const x = p[0] - m[3], y = p[1] - m[7], z = p[2] - m[11];
    return [
      (A * x + (c * h - b * i) * y + (b * f - c * e) * z) / det,
      (B * x + (a * i - c * g2) * y + (c * d - a * f) * z) / det,
      (C * x + (b * g2 - a * h) * y + (a * e - b * d) * z) / det,
    ];
  }

  /* ----------------------------------------------------------------------------------------- material */

  /**
   * Set the current material (see `mats.js`: `M.plaster('#9CC4B4')`, `M.gold`, ...). Fields that are missing
   * keep their value, so `g.mat({ ao: 0.6 })` only darkens.
   * @param {import('../mats.js').Mat} m
   */
  mat(m) {
    if (!m) return this;
    const c = this.cur;
    if (m.kind !== undefined) c[0] = m.kind;
    if (m.pattern !== undefined) c[1] = m.pattern;
    if (m.param !== undefined) c[2] = Math.max(0, Math.min(255, Math.round(m.param)));
    if (m.aux !== undefined) c[3] = Math.max(0, Math.min(255, Math.round(m.aux)));
    if (m.rgb) {
      c[4] = m.rgb[0];
      c[5] = m.rgb[1];
      c[6] = m.rgb[2];
    }
    if (m.ao !== undefined) c[7] = Math.max(0, Math.min(255, Math.round(m.ao * 255)));
    return this;
  }

  /** Ambient occlusion of what follows: 1 open, 0.5 a deep reveal or the underside of a portico. */
  ao(v) {
    this.cur[7] = Math.max(0, Math.min(255, Math.round(v * 255)));
    return this;
  }

  /** Floodlight weight of what follows: 1 normal, 2 the brightest thing on the square, 0 never floodlit. */
  flood(v) {
    if (this.cur[0] !== KIND.glass) this.cur[3] = Math.max(0, Math.min(255, Math.round(v * 127.5)));
    return this;
  }

  /** What hangs behind the glass that follows: a name of `GLASS_USE` (`'shop'`), or nothing for that of the model. */
  glass(use) {
    this.glassUse = use in GLASS_USE ? GLASS_USE[use] : modelGlass;
    return this;
  }

  /**
   * The glass of a window: one sheet, or the outline `pts` of its arched head, that knows its place in the window (see
   * glazing.js), so that the shader can hang a blind in it and tilt its panes one by one.
   * @param {{x: number, y: number, w: number, h: number, z?: number, head?: string, bars?: number[], frame?: number[],
   *   drawn?: number, glass?: string, pts?: number[][]}} o middle and foot of the opening, its size, its plane; `bars`
   *   panes across and up; `frame` colour of the frame; `drawn`: the shader draws 1 the frame, bars and head, 2 the outer frame
   */
  pane(o) {
    const { x, y, w, h } = o, z = o.z || 0, x0 = x - w / 2;
    const use = o.glass in GLASS_USE ? GLASS_USE[o.glass] : this.glassUse;
    const pts = o.pts || [[x0, y], [x0 + w, y], [x0 + w, y + h], [x0, y + h]];
    const at = pts.map((p) => [p[0], p[1], z]);
    // (a window may be glazed with something else: a painted panel, a shutter)
    if (this.cur[0] !== KIND.glass || use === GLASS_USE.none || w > PANE_MAX[0] || h > PANE_MAX[1]) return this.face(at);
    const uv = pts.map((p) => [this.flip ? x0 + w - p[0] : p[0] - x0, p[1] - y]);
    const keep = this.cur.slice();
    this._paneMat(paneBytes({ w, h, use, head: o.head, bars: o.bars, frame: o.frame, drawn: o.drawn }));
    this.face(at, { uv });
    this.cur = keep;
    return this;
  }

  _paneMat(b) {
    const c = this.cur;
    c[1] = b[0];
    c[2] = b[1];
    c[4] = b[2];
    c[5] = b[3];
    c[6] = b[4];
  }

  /**
   * The `aux` value of a window pane that is lit at night with probability `p` (0 = always dark): write it to
   * every vertex of the pane (`g.mat({ ...M.glass, aux: g.litAux(0.4) })`). Inside a part it is a pane number,
   * and every `stamp` of the part draws a new random number per pane, so copies do not light up together.
   */
  litAux(p) {
    if (!(p > 0)) return 0;
    const byte = Math.max(1, Math.min(255, Math.round(p * 255)));
    if (this.isPart) {
      const id = (this._panes++ % 255) + 1;
      this.paneP[id] = byte;
      return id;
    }
    const h = hash32((this.seed ^ Math.imul(++this._stamps, 0x9e3779b1)) >>> 0);
    return (h & 255) < byte ? 1 + ((h >>> 8) % 255) : 0;
  }

  /* --------------------------------------------------------------------------------------- primitives */

  _grow(n) {
    let cap = this.cap;
    while (cap < n) cap *= 2;
    const grow = (a, k) => {
      const b = new a.constructor(cap * k);
      b.set(a.subarray(0, this.nv * k));
      return b;
    };
    this.pos = grow(this.pos, 3);
    this.nrm = grow(this.nrm, 3);
    this.uvs = grow(this.uvs, 2);
    this.col = grow(this.col, 4);
    this.mt = grow(this.mt, 4);
    this.cap = cap;
  }

  /**
   * Add a vertex in the current frame with the current material.
   * @returns {number} its index
   */
  vert(x, y, z, nx, ny, nz, u = 0, v = 0) {
    if (this.nv >= this.cap) this._grow(this.nv + 1);
    const m = this.m, n = this.nm, i = this.nv++, c = this.cur;
    const p = this.pos, q = this.nrm;
    p[i * 3] = m[0] * x + m[1] * y + m[2] * z + m[3];
    p[i * 3 + 1] = m[4] * x + m[5] * y + m[6] * z + m[7];
    p[i * 3 + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
    let ax = n[0] * nx + n[1] * ny + n[2] * nz;
    let ay = n[3] * nx + n[4] * ny + n[5] * nz;
    let az = n[6] * nx + n[7] * ny + n[8] * nz;
    if (this.flip) {
      ax = -ax;
      ay = -ay;
      az = -az;
    }
    // always unit length: some primitives hand in normals scaled with their size, which in a rigid frame used
    // to stay unscaled (a small eagle came out with zero normals: NaN in the shader, a black frame after post)
    const l2 = ax * ax + ay * ay + az * az;
    if (l2 > 1e-24 && (l2 < 0.9999 || l2 > 1.0001)) {
      const l = Math.sqrt(l2);
      ax /= l;
      ay /= l;
      az /= l;
    }
    q[i * 3] = ax;
    q[i * 3 + 1] = ay;
    q[i * 3 + 2] = az;
    this.uvs[i * 2] = u;
    this.uvs[i * 2 + 1] = v;
    const k = i * 4;
    this.mt[k] = c[0];
    this.mt[k + 1] = c[1];
    this.mt[k + 2] = c[2];
    this.mt[k + 3] = c[3];
    this.col[k] = c[4];
    this.col[k + 1] = c[5];
    this.col[k + 2] = c[6];
    this.col[k + 3] = c[7];
    return i;
  }

  /** Add a triangle by vertex indices (counter-clockwise seen from outside, in the current frame). */
  tri(a, b, c) {
    if (this.ni + 3 > this.idx.length) {
      const next = new Uint32Array(this.idx.length * 2);
      next.set(this.idx);
      this.idx = next;
    }
    const k = this.ni;
    this.idx[k] = a;
    if (this.flip) {
      this.idx[k + 1] = c;
      this.idx[k + 2] = b;
    } else {
      this.idx[k + 1] = b;
      this.idx[k + 2] = c;
    }
    this.ni = k + 3;
  }

  /** Two triangles a-b-c, a-c-d. */
  quadi(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /**
   * A flat polygon from points `[x, y, z]` (convex, or any simple polygon when `opts.concave`), counter-clockwise
   * seen from outside. The normal is computed; `uv` is metres along the face (horizontal) and up, measured in
   * the root frame so that masonry courses line up across the faces of a building.
   * @param {number[][]} pts
   * @param {{concave?: boolean, holes?: number[][][], uv?: number[][]}} [opts]
   */
  face(pts, opts) {
    const n = pts.length;
    if (n < 3) return this;
    // Newell normal
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return this;
    nx /= l;
    ny /= l;
    nz /= l;
    const all = opts && opts.holes ? pts.concat(...opts.holes) : pts;
    const v0 = this.nv;
    const uvIn = opts && opts.uv;
    // uv basis in the root frame
    const m = this.m, q = this.nm;
    let wx = q[0] * nx + q[1] * ny + q[2] * nz, wy = q[3] * nx + q[4] * ny + q[5] * nz, wz = q[6] * nx + q[7] * ny + q[8] * nz;
    const wl = Math.hypot(wx, wy, wz) || 1;
    wx /= wl;
    wy /= wl;
    wz /= wl;
    if (this.flip) {
      wx = -wx;
      wy = -wy;
      wz = -wz;
    }
    const horiz = Math.abs(wy) > 0.9;
    // tangent: horizontal, to the right when looking at the face from outside
    let tx = wz, tz = -wx;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    // an upright sheet of plain glass is a window of its size
    let keep = null, u0 = 0, vm = 0;
    if (this.cur[0] === KIND.glass && this.cur[1] === 0 && !uvIn && Math.abs(wy) < 0.35 && this.glassUse !== GLASS_USE.none) {
      let u1 = -Infinity, v1 = -Infinity;
      u0 = vm = Infinity;
      for (const p of all) {
        const u = (m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3]) * tx + (m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]) * tz;
        const v = m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7];
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        vm = Math.min(vm, v);
        v1 = Math.max(v1, v);
      }
      const w = u1 - u0, h = v1 - vm;
      if (w >= PANE_MIN && h >= PANE_MIN && w <= PANE_MAX[0] && h <= PANE_MAX[1]) {
        keep = this.cur.slice();
        this._paneMat(paneBytes({ w, h, use: this.glassUse }));
      } else u0 = vm = 0;
    }
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      let u, v;
      if (uvIn) {
        u = uvIn[i][0];
        v = uvIn[i][1];
      } else {
        const X = m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3];
        const Y = m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7];
        const Z = m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11];
        if (horiz) {
          u = X;
          v = Z;
        } else {
          u = X * tx + Z * tz - u0;
          v = Y - vm;
        }
      }
      this.vert(p[0], p[1], p[2], nx, ny, nz, u, v);
    }
    if (keep) this.cur = keep;
    if (n === 3 && all.length === 3) this.tri(v0, v0 + 1, v0 + 2);
    else if (n === 4 && all.length === 4 && !(opts && opts.concave)) this.quadi(v0, v0 + 1, v0 + 2, v0 + 3);
    else if (!(opts && (opts.concave || opts.holes))) {
      for (let i = 1; i + 1 < n; i++) this.tri(v0, v0 + i, v0 + i + 1);
    } else {
      // project to the dominant plane and triangulate
      const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      const flat = new Float64Array(all.length * 2);
      let sign;
      for (let i = 0; i < all.length; i++) {
        const p = all[i];
        if (az >= ax && az >= ay) {
          flat[2 * i] = p[0];
          flat[2 * i + 1] = p[1];
          sign = nz;
        } else if (ay >= ax) {
          flat[2 * i] = p[2];
          flat[2 * i + 1] = p[0];
          sign = ny;
        } else {
          flat[2 * i] = p[1];
          flat[2 * i + 1] = p[2];
          sign = nx;
        }
      }
      const holeIdx = [];
      if (opts.holes) {
        let o = n;
        for (const h of opts.holes) {
          holeIdx.push(o);
          o += h.length;
        }
      }
      const t = earcut(flat, holeIdx.length ? holeIdx : undefined, 2);
      for (let i = 0; i < t.length; i += 3) {
        const a = t[i], b = t[i + 1], c = t[i + 2];
        // orientation of the triangle in the projection
        const cr = (flat[2 * b] - flat[2 * a]) * (flat[2 * c + 1] - flat[2 * a + 1]) - (flat[2 * b + 1] - flat[2 * a + 1]) * (flat[2 * c] - flat[2 * a]);
        if (cr * sign >= 0) this.tri(v0 + a, v0 + b, v0 + c);
        else this.tri(v0 + a, v0 + c, v0 + b);
      }
    }
    return this;
  }

  /** A flat quad from four points `[x, y, z]`, counter-clockwise seen from outside. */
  quad(a, b, c, d, uv) {
    return this.face([a, b, c, d], uv ? { uv } : undefined);
  }

  /* -------------------------------------------------------------------------------------------- parts */

  /**
   * Build a reusable part: `fn` draws into a fresh `Geo` (same level of detail, current material), which can
   * then be placed many times with `put` / `stamp`. This is how repeated elements stay cheap to build.
   * @param {(p: Geo) => void} fn
   * @returns {Geo}
   */
  part(fn) {
    const p = new Geo({ lod: this.lod, quality: this.quality, seed: this.seed, items: [] });
    p.cur = this.cur.slice();
    p.glassUse = this.glassUse;
    p.isPart = true;
    fn(p);
    return p;
  }

  /**
   * Copy a part into this geometry through the current transform. Each copy gives the windows of the part new
   * random numbers, so they do not all light up together at night.
   * @param {Geo} part
   */
  stamp(part) {
    const n = part.nv;
    if (n === 0 && !part.texts) return this;
    if (this.nv + n > this.cap) this._grow(this.nv + n);
    const m = this.m, q = this.nm, v0 = this.nv;
    const sp = part.pos, sn = part.nrm, p = this.pos, d = this.nrm;
    const norm = !this.rigid;
    const sg = this.flip ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const x = sp[i * 3], y = sp[i * 3 + 1], z = sp[i * 3 + 2];
      const o = (v0 + i) * 3;
      p[o] = m[0] * x + m[1] * y + m[2] * z + m[3];
      p[o + 1] = m[4] * x + m[5] * y + m[6] * z + m[7];
      p[o + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
      const nx = sn[i * 3], ny = sn[i * 3 + 1], nz = sn[i * 3 + 2];
      let ax = (q[0] * nx + q[1] * ny + q[2] * nz) * sg;
      let ay = (q[3] * nx + q[4] * ny + q[5] * nz) * sg;
      let az = (q[6] * nx + q[7] * ny + q[8] * nz) * sg;
      const l2 = ax * ax + ay * ay + az * az;
      if (l2 > 1e-24 && (norm || l2 < 0.9999 || l2 > 1.0001)) {
        const l = Math.sqrt(l2);
        ax /= l;
        ay /= l;
        az /= l;
      }
      d[o] = ax;
      d[o + 1] = ay;
      d[o + 2] = az;
    }
    this.uvs.set(part.uvs.subarray(0, n * 2), v0 * 2);
    this.col.set(part.col.subarray(0, n * 4), v0 * 4);
    this.mt.set(part.mt.subarray(0, n * 4), v0 * 4);
    if (part.hasPanes === undefined) part.hasPanes = part._anyPane();
    if (part.hasPanes && (sg < 0 || norm || Math.abs(m[0] * m[0] + m[4] * m[4] + m[8] * m[8] - 1) > 1e-3)) this._turnPanes(part, v0);
    // windows: the part stores pane numbers; every copy draws its own random number per pane
    if (part._panes) {
      const stampId = ++this._stamps;
      const mt = this.mt;
      const map = new Uint8Array(256);
      const done = new Uint8Array(256);
      for (let i = 0; i < n; i++) {
        const k = (v0 + i) * 4;
        const id = mt[k + 3];
        if (mt[k] !== KIND.glass || id === 0) continue;
        if (!done[id]) {
          done[id] = 1;
          const prob = part.paneP[id] || 0;
          if (this.isPart) {
            const nid = (this._panes++ % 255) + 1;
            this.paneP[nid] = prob;
            map[id] = nid;
          } else {
            const h = hash32((this.seed ^ Math.imul(stampId, 0x9e3779b1) ^ Math.imul(id, 0x85ebca6b)) >>> 0);
            map[id] = (h & 255) < prob ? 1 + ((h >>> 8) % 255) : 0;
          }
        }
        mt[k + 3] = map[id];
      }
    }
    this.nv += n;
    const si = part.idx;
    if (this.ni + part.ni > this.idx.length) {
      let cap = this.idx.length;
      while (cap < this.ni + part.ni) cap *= 2;
      const next = new Uint32Array(cap);
      next.set(this.idx.subarray(0, this.ni));
      this.idx = next;
    }
    const di = this.idx;
    let o = this.ni;
    if (this.flip) {
      for (let i = 0; i < part.ni; i += 3) {
        di[o++] = si[i] + v0;
        di[o++] = si[i + 2] + v0;
        di[o++] = si[i + 1] + v0;
      }
    } else {
      for (let i = 0; i < part.ni; i++) di[o++] = si[i] + v0;
    }
    this.ni = o;
    if (part.texts && part.texts.nv) {
      const t = this.textGeo();
      const keep = { m: t.m, nm: t.nm, flip: t.flip, rigid: t.rigid };
      t.m = this.m;
      t.nm = this.nm;
      t.flip = this.flip;
      t.rigid = this.rigid;
      const base = t.nv;
      const itemBase = this.items.length;
      t.stamp(part.texts);
      Object.assign(t, keep);
      for (const it of part.items) this.items.push({ ...it, v0: it.v0 + base, id: itemBase + it.id });
    }
    return this;
  }

  _anyPane() {
    const mt = this.mt;
    for (let k = 0, e = this.nv * 4; k < e; k += 4) if (mt[k] === KIND.glass && mt[k + 1] >= PANE) return true;
    return false;
  }

  /** Panes of a part that was stamped mirrored or in another size: their places in the window follow. */
  _turnPanes(part, v0) {
    const m = this.m, q = part.nrm, uv = this.uvs, col = this.col, mt = this.mt;
    const sy = Math.hypot(m[1], m[5], m[9]);
    for (let i = 0; i < part.nv; i++) {
      const a = v0 + i, k = a * 4;
      if (mt[k] !== KIND.glass || mt[k + 1] < PANE) continue;
      const nx = q[i * 3], nz = q[i * 3 + 2], l = Math.hypot(nx, nz) || 1, tx = nz / l, tz = -nx / l;
      const sx = Math.hypot(m[0] * tx + m[2] * tz, m[4] * tx + m[6] * tz, m[8] * tx + m[10] * tz);
      const w = col[k] * PANE_W;
      uv[a * 2] = (this.flip ? w - uv[a * 2] : uv[a * 2]) * sx;
      uv[a * 2 + 1] *= sy;
      col[k] = Math.max(1, Math.min(255, Math.round(col[k] * sx)));
      col[k + 1] = Math.max(1, Math.min(255, Math.round(col[k + 1] * sy)));
    }
  }

  /**
   * Every pane gets the number of its window from where the window stands on its front, never from the order of building:
   * the near and the middle level then hang the same blinds. On the far level the painted windows (`PATTERN.windows`)
   * learn what hangs behind them.
   */
  _numberPanes() {
    const { mt, uvs, col, pos, nrm } = this;
    for (let i = 0; i < this.nv; i++) {
      const k = i * 4;
      if (mt[k] !== KIND.glass) {
        if (mt[k + 1] === PATTERN.windows) mt[k + 1] += Math.min(this.glassUse, GLASS_USE.hall);
        continue;
      }
      if (mt[k + 1] < PANE) continue;
      const nx = nrm[i * 3], nz = nrm[i * 3 + 2], l = Math.hypot(nx, nz) || 1;
      const u = (pos[i * 3] * nz - pos[i * 3 + 2] * nx) / l - uvs[i * 2] + (col[k] * PANE_W) / 2;
      const v = pos[i * 3 + 1] - uvs[i * 2 + 1];
      const side = Math.round(Math.atan2(nx, nz) * 2.5 + 0.21);
      const one = hash32((Math.round(u * 1.7 + 0.137) * 73856093) ^ (Math.round(v * 1.3 + 0.37) * 19349663) ^ (side * 83492791));
      const hall = hash32((Math.floor(u / 13.7 + 0.31) * 73856093) ^ (Math.round(v * 0.5 + 0.21) * 19349663) ^ (side * 50331653) ^ 0x5bd1e995);
      mt[k + 2] = (mt[k + 2] & 192) | ((hall >>> 9) & 7) << 3 | ((one >>> 7) & 7);
    }
  }

  /**
   * Place a part: `put(part, x, y, z, ry, s)` = translate, rotate about y (degrees), uniform scale, stamp.
   * @param {Geo} part
   */
  put(part, x = 0, y = 0, z = 0, ry = 0, s = 1) {
    this.push();
    this.at(x, y, z);
    if (ry) this.rotY(ry);
    if (s !== 1) this.scale(s);
    this.stamp(part);
    return this.pop();
  }

  /** The `Geo` that holds the text quads (they become a second mesh with the text atlas). */
  textGeo() {
    if (!this.texts) this.texts = new Geo({ lod: this.lod, quality: this.quality, seed: this.seed, items: this.items, capacity: 64 });
    return this.texts;
  }

  /* ------------------------------------------------------------------------------------------- output */

  /** Axis-aligned bounds of what was written: `[minX, minY, minZ, maxX, maxY, maxZ]`. */
  bounds() {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const p = this.pos;
    for (let i = 0; i < this.nv * 3; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = p[i + k];
        if (v < b[k]) b[k] = v;
        if (v > b[k + 3]) b[k + 3] = v;
      }
    }
    return b;
  }

  /**
   * Vertices left without a normal (a primitive that handed in a zero vector) take the normal of a triangle
   * they belong to, or "up" when every one of their triangles is degenerate: a zero normal is NaN in the shader.
   * @returns {number} how many were fixed
   */
  _fixNormals() {
    const n = this.nv, q = this.nrm;
    let missing = null, count = 0;
    for (let v = 0; v < n; v++) {
      const x = q[v * 3], y = q[v * 3 + 1], z = q[v * 3 + 2];
      if (x * x + y * y + z * z < 1e-6) {
        if (!missing) missing = new Uint8Array(n);
        missing[v] = 1;
        count++;
      }
    }
    if (!missing) return 0;
    const P = this.pos, I = this.idx;
    for (let t = 0; t < this.ni; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      if (missing[a] !== 1 && missing[b] !== 1 && missing[c] !== 1) continue;
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
      const wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l < 1e-12) continue;
      nx /= l;
      ny /= l;
      nz /= l;
      for (const v of [a, b, c]) {
        if (missing[v] !== 1) continue;
        q[v * 3] = nx;
        q[v * 3 + 1] = ny;
        q[v * 3 + 2] = nz;
        missing[v] = 2;
      }
    }
    for (let v = 0; v < n; v++) {
      if (missing[v] !== 1) continue;
      q[v * 3] = 0;
      q[v * 3 + 1] = 1;
      q[v * 3 + 2] = 0;
    }
    return count;
  }

  /**
   * Trimmed typed arrays, ready to cross the worker boundary.
   * @returns {import('../../geom/meshbuf.js').MeshData|null} null when nothing was drawn
   */
  finish() {
    if (this.ni === 0) return null;
    const n = this.nv;
    const normal = new Int8Array(n * 3);
    const q = this.nrm;
    this._fixNormals();
    this._numberPanes();
    for (let i = 0; i < n * 3; i++) {
      const r = Math.round(q[i] * 127);
      normal[i] = r < -127 ? -127 : r > 127 ? 127 : r;
    }
    return {
      attributes: {
        position: this.pos.slice(0, n * 3),
        normal,
        uv: this.uvs.slice(0, n * 2),
        aCol: this.col.slice(0, n * 4),
        aMat: this.mt.slice(0, n * 4),
      },
      index: n < 65536 ? new Uint16Array(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni),
      count: n,
      triangles: this.ni / 3,
      bounds: this.bounds(),
    };
  }
}

/** Signed area of a 2D ring `[[x, y], ...]` (positive = counter-clockwise with y up). */
export function ringArea2(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Triangulate a 2D polygon with holes; returns vertex list and index triples. */
export function triangulate2(outer, holes) {
  const all = holes && holes.length ? outer.concat(...holes) : outer;
  const flat = new Float64Array(all.length * 2);
  for (let i = 0; i < all.length; i++) {
    flat[2 * i] = all[i][0];
    flat[2 * i + 1] = all[i][1];
  }
  const hi = [];
  if (holes) {
    let o = outer.length;
    for (const h of holes) {
      hi.push(o);
      o += h.length;
    }
  }
  return { pts: all, tris: earcut(flat, hi.length ? hi : undefined, 2), flat };
}
