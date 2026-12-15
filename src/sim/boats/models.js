/**
 * Procedural vessel models (life.md 8.1), DOM-free: every vessel type of types.js as a triangle soup with true
 * dimensions, built once at start (a few milliseconds per type) and handed to the renderer (batch.js).
 *
 * Local frame of a model: metres, bow towards -Z, starboard towards +X, y = 0 at the still waterline. A model
 * is non-indexed triangles with per-vertex `position`, `normal`, `color` (linear), `uv` and `aux`
 * (`aux.x` the material code `CODE`, `aux.y` a parameter: the seat number of a passenger, starting at 1).
 * The colour of `HULL`, `BAND` and `CLOTH` parts comes from the instance (its livery), not from `color`.
 *
 * ```js
 * const m = buildModel(TYPES.fontanka, 0);   // { position, normal, color, uv, aux, triangles, seats, lights }
 * ```
 * Level 0 is the close model (passengers, benches, fenders, rails); level 1 the far one (hull and masses).
 */
import { Rng, seedFrom } from '../../core/rng.js';

/** Material codes (`aux.x`), read by the shaders of batch.js. */
export const CODE = Object.freeze({
  PLAIN: 0,
  HULL: 1,
  BAND: 2,
  GLASS: 3,
  RED: 4,
  GREEN: 5,
  WHITE: 6,
  NAME: 7,
  FLAG: 8,
  WINDOW: 9,
  PERSON: 10,
  BULB: 11,
  METAL: 12,
  WOOD: 13,
  CLOTH: 14,
  RUBBER: 15,
  DECK: 16,
  SKIN: 17,
});

/** sRGB hex to linear [r, g, b]. */
export function lin(hex) {
  const f = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}

/** Triangle soup with the attributes of a vessel model. */
export class Soup {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.u = [];
    this.a = [];
    this.rgb = [1, 1, 1];
    this.code = 0;
    this.param = 0;
    /** Lamps for the far glow (batch.js): [x, y, z, kind] kind 0 red 1 green 2 white 3 warm. */
    this.lights = [];
  }

  /** Current colour and code. @param {number} hex sRGB @param {number} [code] */
  set(hex, code = CODE.PLAIN, param = 0) {
    this.rgb = lin(hex);
    this.code = code;
    this.param = param;
    return this;
  }

  _v(x, y, z, nx, ny, nz, u, v) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(this.rgb[0], this.rgb[1], this.rgb[2]);
    this.u.push(u, v);
    this.a.push(this.code, this.param);
  }

  /**
   * A flat triangle; its winding is chosen so that the normal points along (dx, dy, dz) (or away from the
   * point when `away`). UVs optional.
   */
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, away = false, uv = null) {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l;
    ny /= l;
    nz /= l;
    let rx = dx, ry = dy, rz = dz;
    if (away) {
      rx = (ax + bx + cx) / 3 - dx;
      ry = (ay + by + cy) / 3 - dy;
      rz = (az + bz + cz) / 3 - dz;
    }
    const uv0 = uv || [0, 0, 0, 0, 0, 0];
    if (nx * rx + ny * ry + nz * rz < 0) {
      this._v(ax, ay, az, -nx, -ny, -nz, uv0[0], uv0[1]);
      this._v(cx, cy, cz, -nx, -ny, -nz, uv0[4], uv0[5]);
      this._v(bx, by, bz, -nx, -ny, -nz, uv0[2], uv0[3]);
    } else {
      this._v(ax, ay, az, nx, ny, nz, uv0[0], uv0[1]);
      this._v(bx, by, bz, nx, ny, nz, uv0[2], uv0[3]);
      this._v(cx, cy, cz, nx, ny, nz, uv0[4], uv0[5]);
    }
  }

  /** Quad a b c d (in order round its edge), facing (dx, dy, dz) or away from a point. */
  quad(a, b, c, d, dx, dy, dz, away = false, uv = null) {
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], dx, dy, dz, away, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]);
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], dx, dy, dz, away, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]);
  }

  /** A triangle with its own vertex normals (smooth surfaces). n* are unit normals. */
  triN(a, b, c, na, nb, nc) {
    this._v(a[0], a[1], a[2], na[0], na[1], na[2], 0, 0);
    this._v(b[0], b[1], b[2], nb[0], nb[1], nb[2], 0, 0);
    this._v(c[0], c[1], c[2], nc[0], nc[1], nc[2], 0, 0);
  }

  /**
   * Axis-aligned box. `skip`: string of faces to leave out: 'b' bottom, 't' top, 'f' front (-Z), 'r' rear (+Z),
   * 'l' left (-X), 's' starboard (+X).
   */
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1];
    const P = (i, j, k) => [X[i], Y[j], Z[k]];
    if (!skip.includes('b')) this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), 0, -1, 0);
    if (!skip.includes('t')) this.quad(P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), 0, 1, 0);
    if (!skip.includes('f')) this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), 0, 0, -1);
    if (!skip.includes('r')) this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), 0, 0, 1);
    if (!skip.includes('l')) this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), -1, 0, 0);
    if (!skip.includes('s')) this.quad(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), 1, 0, 0);
  }

  /** Box by centre and size. */
  cbox(cx, cy, cz, sx, sy, sz, skip = '') {
    this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip);
  }

  /**
   * A box between two points (a beam, a stay, a strut) of square section `t`.
   */
  beam(ax, ay, az, bx, by, bz, t) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-6) return;
    const fx = dx / L, fy = dy / L, fz = dz / L;
    // two perpendicular axes
    let px = -fz, py = 0, pz = fx;
    if (Math.hypot(px, pz) < 0.1) (px = 1), (py = 0), (pz = 0);
    let pl = Math.hypot(px, py, pz);
    px /= pl;
    py /= pl;
    pz /= pl;
    const qx = fy * pz - fz * py, qy = fz * px - fx * pz, qz = fx * py - fy * px;
    const h = t / 2;
    const c = [];
    for (const [s1, s2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.push([px * s1 * h + qx * s2 * h, py * s1 * h + qy * s2 * h, pz * s1 * h + qz * s2 * h]);
    }
    const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2;
    for (let i = 0; i < 4; i++) {
      const p = c[i], q = c[(i + 1) % 4];
      this.quad([ax + p[0], ay + p[1], az + p[2]], [ax + q[0], ay + q[1], az + q[2]], [bx + q[0], by + q[1], bz + q[2]], [bx + p[0], by + p[1], bz + p[2]], mx, my, mz, true);
    }
  }

  /** Vertical cylinder (or along X / Z with `axis`), `seg` sides, optional caps. Smooth sides. */
  cyl(cx, cy, cz, r, h, seg = 8, axis = 'y', caps = true) {
    const pt = (a, t) => {
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      if (axis === 'y') return [cx + u, cy + t, cz + v];
      if (axis === 'x') return [cx + t, cy + u, cz + v];
      return [cx + u, cy + v, cz + t];
    };
    const nrm = (a) => {
      const u = Math.cos(a), v = Math.sin(a);
      if (axis === 'y') return [u, 0, v];
      if (axis === 'x') return [0, u, v];
      return [u, v, 0];
    };
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p00 = pt(a0, 0), p10 = pt(a1, 0), p01 = pt(a0, h), p11 = pt(a1, h);
      const n0 = nrm(a0), n1 = nrm(a1);
      // winding: outward normal; check orientation with a flat test
      const fx = (p00[0] + p11[0]) / 2, fy = (p00[1] + p11[1]) / 2, fz = (p00[2] + p11[2]) / 2;
      const c0 = pt(0, h / 2);
      const ccx = axis === 'y' ? cx : axis === 'x' ? cx + h / 2 : cx;
      const ccy = axis === 'y' ? cy + h / 2 : cy;
      const ccz = axis === 'z' ? cz + h / 2 : cz;
      void c0;
      void fx;
      void fy;
      void fz;
      this._triOriented(p00, p10, p11, n0, n1, n1, ccx, ccy, ccz);
      this._triOriented(p00, p11, p01, n0, n1, n0, ccx, ccy, ccz);
      if (caps) {
        const b = pt(0, 0), t = pt(0, h);
        const cb = axis === 'y' ? [cx, cy, cz] : axis === 'x' ? [cx, cy, cz] : [cx, cy, cz];
        const ct = axis === 'y' ? [cx, cy + h, cz] : axis === 'x' ? [cx + h, cy, cz] : [cx, cy, cz + h];
        void b;
        void t;
        const ax = axis === 'y' ? [0, 1, 0] : axis === 'x' ? [1, 0, 0] : [0, 0, 1];
        this.tri(cb[0], cb[1], cb[2], p00[0], p00[1], p00[2], p10[0], p10[1], p10[2], -ax[0], -ax[1], -ax[2]);
        this.tri(ct[0], ct[1], ct[2], p01[0], p01[1], p01[2], p11[0], p11[1], p11[2], ax[0], ax[1], ax[2]);
      }
    }
  }

  /** Smooth triangle with winding chosen so that the face points away from (ix, iy, iz). */
  _triOriented(a, b, c, na, nb, nc, ix, iy, iz) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const rx = (a[0] + b[0] + c[0]) / 3 - ix, ry = (a[1] + b[1] + c[1]) / 3 - iy, rz = (a[2] + b[2] + c[2]) / 3 - iz;
    if (nx * rx + ny * ry + nz * rz < 0) this.triN(a, c, b, na, nc, nb);
    else this.triN(a, b, c, na, nb, nc);
  }

  /**
   * A prism along Z from a convex profile in (x, y) (counter-clockwise or not), from z0 to z1, capped.
   * Smooth sides when `smooth`.
   */
  prismZ(profile, z0, z1, caps = true, smooth = false) {
    const n = profile.length / 2;
    let cx = 0, cy = 0;
    for (let i = 0; i < n; i++) (cx += profile[i * 2]), (cy += profile[i * 2 + 1]);
    cx /= n;
    cy /= n;
    const cz = (z0 + z1) / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = profile[i * 2], ay = profile[i * 2 + 1], bx = profile[j * 2], by = profile[j * 2 + 1];
      if (!smooth) {
        this.quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], cx, cy, cz, true);
      } else {
        const na = norm2(ax - cx, ay - cy), nb = norm2(bx - cx, by - cy);
        this._triOriented([ax, ay, z0], [bx, by, z0], [bx, by, z1], na, nb, nb, cx, cy, cz);
        this._triOriented([ax, ay, z0], [bx, by, z1], [ax, ay, z1], na, nb, na, cx, cy, cz);
      }
    }
    if (caps) {
      for (let i = 1; i < n - 1; i++) {
        const a = 0, b = i, c = i + 1;
        this.tri(profile[a * 2], profile[a * 2 + 1], z0, profile[b * 2], profile[b * 2 + 1], z0, profile[c * 2], profile[c * 2 + 1], z0, 0, 0, -1);
        this.tri(profile[a * 2], profile[a * 2 + 1], z1, profile[b * 2], profile[b * 2 + 1], z1, profile[c * 2], profile[c * 2 + 1], z1, 0, 0, 1);
      }
    }
  }

  /** Lamp: a small emissive box of a code, recorded for the far glow. */
  lamp(code, x, y, z, s = 0.14) {
    const keep = [this.rgb, this.code, this.param];
    this.set(code === CODE.RED ? 0xaa1111 : code === CODE.GREEN ? 0x118833 : code === CODE.BULB ? 0xffd890 : 0xf4f4f0, code);
    this.cbox(x, y, z, s, s * 1.3, s);
    this.lights.push(x, y + s * 0.2, z, code === CODE.RED ? 0 : code === CODE.GREEN ? 1 : code === CODE.WHITE ? 2 : 3);
    [this.rgb, this.code, this.param] = keep;
  }

  /** Pack into typed arrays. */
  pack() {
    return {
      position: new Float32Array(this.p),
      normal: new Float32Array(this.n),
      color: new Float32Array(this.c),
      uv: new Float32Array(this.u),
      aux: new Float32Array(this.a),
      triangles: this.p.length / 9,
      lights: new Float32Array(this.lights),
    };
  }
}

function norm2(x, y) {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l, 0];
}

/**
 * Hull: a lofted, smooth-shaded hull with a sheer line, a raked bow, a transom, the livery band at the sheer, the
 * boot top and antifouling below the waterline, and a deck (sunk inside bulwarks when `deck` < `fb`).
 * @param {Soup} g
 * @param {Object} o
 * @param {number} o.L @param {number} o.B beam @param {number} o.fb gunwale height above water amidships
 * @param {number} o.dr draught @param {number} [o.bow] fraction of L in the bow taper (0.3)
 * @param {number} [o.stern] fraction of L in the stern taper (0.12) @param {number} [o.transom] stern half-width ratio
 * @param {number} [o.rake] stem rake, metres @param {number} [o.sheer] rise of the gunwale at the bow
 * @param {number} [o.deck] deck height (default fb) @param {number} [o.band] band height below the gunwale
 * @param {number} [o.flare] how much wider the gunwale is than the waterline (0..0.2)
 * @param {number} [o.sections] @param {number} [o.deckColor] @param {number} [o.bottom] antifouling colour
 * @param {number} [o.hullCode] code of the topsides (HULL; WOOD for varnished hulls)
 * @param {boolean} [o.roundStern]
 */
export function hull(g, o) {
  const L = o.L, B2 = o.B / 2;
  const bow = o.bow ?? 0.3, stern = o.stern ?? 0.12, transom = o.transom ?? 0.8;
  const rake = o.rake ?? 1.0, sheer = o.sheer ?? 0.3, fb = o.fb, dr = o.dr;
  const deck = o.deck ?? fb, band = o.band ?? 0.25, flare = o.flare ?? 0.06;
  const NS = o.sections || 14;
  const zs = [];
  for (let i = 0; i <= NS; i++) {
    // denser at the bow
    const u = i / NS;
    zs.push(u < 0.5 ? u * 1.2 : 0.6 + (u - 0.5) * 0.8);
  }
  // u: 0 stern .. 1 bow (normalise the table above)
  for (let i = 0; i <= NS; i++) zs[i] /= zs[NS];
  const sec = [];
  for (let i = 0; i <= NS; i++) {
    const u = zs[i];
    let w = B2;
    const tb = u > 1 - bow ? Math.min(1, (u - (1 - bow)) / bow) : 0;
    if (tb > 0) w = B2 * Math.pow(Math.max(0, Math.cos((tb * Math.PI) / 2)), 0.75);
    if (u < stern) w = B2 * (transom + (1 - transom) * Math.sin(((u / stern) * Math.PI) / 2));
    if (o.roundStern && u < stern) w = B2 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / stern, 2))) * 0.98 + 0.02;
    const top = fb + sheer * tb * tb + (u < stern ? 0.08 * (1 - u / stern) : 0);
    const keel = -dr * (1 - Math.pow(tb, 1.6)) + tb * tb * fb * 0.35;
    const zc = L / 2 - u * L; // +Z stern, -Z bow
    const rk = rake * tb * tb;
    // profile points (starboard), top to keel: y and half-width factor
    const wl = 0.06;
    const pts = [
      [w * (1 + flare * 0), top],
      [w, Math.max(top - band, wl + 0.05)],
      [w * (1 - flare), wl],
      [w * (1 - flare) * 0.93, keel * 0.45],
      [w * 0.7, keel * 0.88],
      [0, keel],
    ];
    if (pts[1][1] >= pts[0][1]) pts[1][1] = (pts[0][1] + wl) / 2;
    sec.push({ zc, rk, top, keel, pts, w });
  }
  const P = (i, j, side) => {
    const s = sec[i];
    const [x, y] = s.pts[j];
    const f = s.top > s.keel ? (y - s.keel) / (s.top - s.keel) : 0;
    return [x * side, y, s.zc - s.rk * f];
  };
  const NJ = 6;
  // smooth normals by central differences on the grid
  const N = (i, j, side) => {
    const a = P(Math.min(NS, i + 1), j, side), b = P(Math.max(0, i - 1), j, side);
    const c = P(i, Math.min(NJ - 1, j + 1), side), d = P(i, Math.max(0, j - 1), side);
    const t1 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const t2 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = [t1[1] * t2[2] - t1[2] * t2[1], t1[2] * t2[0] - t1[0] * t2[2], t1[0] * t2[1] - t1[1] * t2[0]];
    const p = P(i, j, side);
    const out = [p[0], p[1] - (sec[i].top + sec[i].keel) / 2, 0];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  };
  const hullCode = o.hullCode ?? CODE.HULL;
  const hullHex = o.hullHex ?? 0xffffff;
  const bottom = o.bottom ?? 0x6a2620;
  for (const side of [1, -1]) {
    for (let j = 0; j < NJ - 1; j++) {
      if (j === 0) g.set(o.bandHex ?? 0xffffff, o.bandCode ?? CODE.BAND);
      else if (j === 1) g.set(hullHex, hullCode);
      else g.set(bottom, CODE.PLAIN);
      for (let i = 0; i < NS; i++) {
        const a = P(i, j, side), b = P(i + 1, j, side), c = P(i + 1, j + 1, side), d = P(i, j + 1, side);
        const na = N(i, j, side), nb = N(i + 1, j, side), nc = N(i + 1, j + 1, side), nd = N(i, j + 1, side);
        const mid = [0, (sec[i].top + sec[i].keel) / 2, a[2]];
        g._triOriented(a, b, c, na, nb, nc, mid[0], mid[1], mid[2]);
        g._triOriented(a, c, d, na, nc, nd, mid[0], mid[1], mid[2]);
      }
    }
  }
  // transom
  {
    const s0 = sec[0];
    const ring = [];
    for (let j = 0; j < NJ; j++) ring.push(P(0, j, 1));
    for (let j = NJ - 2; j >= 0; j--) ring.push(P(0, j, -1));
    const cxz = s0.zc + 0.01;
    for (let k = 0; k < ring.length - 1; k++) {
      const a = ring[k], b = ring[k + 1];
      const yA = a[1], yB = b[1];
      g.set(yA > 0.1 && yB > 0.1 ? hullHex : bottom, yA > 0.1 && yB > 0.1 ? hullCode : CODE.PLAIN);
      g.tri(0, (s0.top + s0.keel) / 2, cxz, a[0], a[1], a[2], b[0], b[1], b[2], 0, 0, 1);
    }
  }
  // deck and bulwarks
  const dh = o.deckColor ?? 0x8a7a66;
  const inset = deck < fb - 0.05 ? 0.09 : 0;
  for (let i = 0; i < NS; i++) {
    const a = P(i, 0, 1), b = P(i + 1, 0, 1);
    const wa = Math.max(0, a[0] - inset), wb = Math.max(0, b[0] - inset);
    const ya = Math.min(deck, a[1]), yb = Math.min(deck, b[1]);
    const dya = deck < fb - 0.05 ? deck : a[1], dyb = deck < fb - 0.05 ? deck : b[1];
    g.set(dh, CODE.DECK);
    g.quad([-wa, dya, a[2]], [wa, dya, a[2]], [wb, dyb, b[2]], [-wb, dyb, b[2]], 0, 1, 0);
    if (inset > 0) {
      g.set(o.bulwarkHex ?? 0xe8e6e0, CODE.PLAIN);
      for (const side of [1, -1]) {
        g.quad([wa * side, ya, a[2]], [wb * side, yb, b[2]], [wb * side, b[1], b[2]], [wa * side, a[1], a[2]], -side, 0, 0);
        // cap rail
        g.set(o.capHex ?? 0x6b4a2e, CODE.WOOD);
        g.quad([wa * side, a[1], a[2]], [a[0] * side, a[1], a[2]], [b[0] * side, b[1], b[2]], [wb * side, b[1], b[2]], 0, 1, 0);
        g.set(o.bulwarkHex ?? 0xe8e6e0, CODE.PLAIN);
      }
    }
  }
  if (inset > 0) {
    // inner face of the transom
    const a = P(0, 0, 1);
    g.set(o.bulwarkHex ?? 0xe8e6e0, CODE.PLAIN);
    g.quad([-a[0] + inset, deck, a[2] - 0.02], [a[0] - inset, deck, a[2] - 0.02], [a[0] - inset, a[1], a[2] - 0.02], [-a[0] + inset, a[1], a[2] - 0.02], 0, 0, -1);
  }
  return {
    /** half-width of the gunwale at a z (linear between sections) */
    halfAt(z) {
      for (let i = 0; i < NS; i++) {
        const z0 = sec[i].zc, z1 = sec[i + 1].zc;
        if (z <= z0 && z >= z1) {
          const t = (z0 - z) / (z0 - z1 || 1);
          return sec[i].w + (sec[i + 1].w - sec[i].w) * t;
        }
      }
      return 0;
    },
    topAt(z) {
      for (let i = 0; i < NS; i++) {
        const z0 = sec[i].zc, z1 = sec[i + 1].zc;
        if (z <= z0 && z >= z1) {
          const t = (z0 - z) / (z0 - z1 || 1);
          return sec[i].top + (sec[i + 1].top - sec[i].top) * t;
        }
      }
      return fb;
    },
  };
}

const CLOTHES = [0x1d2533, 0x2b2b2e, 0x4a5060, 0x6b2a2a, 0x2a4a6b, 0x8a8f96, 0xc9c2b0, 0x3d5a3a, 0x7a5a3a, 0xa83232, 0x2e2e48, 0xd8d0c0, 0x5a6b7a, 0x9b7b5a];
const BLANKETS = [0x9e2a2a, 0x8a2424, 0xa7a29a, 0x8f8a84];
const SKINS = [0xe0b49a, 0xd6a58a, 0xc8967a, 0xe8c0a8, 0xb98468];
const HAIR = [0x2a1d15, 0x4a3524, 0x6b4a2a, 0x1a1410, 0x8a7a6a, 0xb8a888, 0x3a2a20];

/**
 * A seated passenger facing -Z (or +Z with `dir` -1) on a seat at height `ys` (top of the seat), feet on the
 * deck at `yd`; standing (the guide, the skipper) with `standing`. About 110 triangles: legs, a torso with
 * sloping shoulders, arms, a round head with hair or a cap. `seat` numbers the passenger (shader: present or
 * not).
 */
export function person(g, x, ys, z, yd, seat, rng, dir = 1, standing = false) {
  const blanket = rng.chance(0.3);
  const cloth = blanket ? rng.pick(BLANKETS) : rng.pick(CLOTHES);
  const legs = rng.pick([0x1d2533, 0x2b2b2e, 0x3a4a6a, 0x4a4036, 0x22262e]);
  const skin = rng.pick(SKINS);
  const hair = rng.pick(HAIR);
  const cap = rng.chance(0.2) ? rng.pick([0xb83a3a, 0x2a3a6a, 0xd8d0c0, 0x303030]) : 0;
  const w = rng.range(0.36, 0.44) * (blanket ? 1.12 : 1);
  const f = -dir; // forward along z
  const zf = (a, b) => [Math.min(z + f * a, z + f * b), Math.max(z + f * a, z + f * b)];
  let y0, y1, zt;
  g.set(legs, CODE.PERSON, seat);
  if (standing) {
    for (const sx of [-1, 1]) g.box(Math.min(x + sx * 0.02, x + sx * 0.15), yd, z - 0.09, Math.max(x + sx * 0.02, x + sx * 0.15), yd + 0.86, z + 0.09, 'bt');
    y0 = yd + 0.84;
    y1 = yd + 1.42;
    zt = z;
  } else {
    // thighs forward of the seat, shins down to the deck
    const [a0, a1] = zf(0, 0.44);
    g.box(x - 0.17, ys, a0, x + 0.17, ys + 0.15, a1, 'b');
    const [b0, b1] = zf(0.32, 0.46);
    g.box(x - 0.16, yd, b0, x + 0.16, ys + 0.02, b1, 'bt');
    y0 = ys + 0.1;
    y1 = ys + 0.12 + rng.range(0.5, 0.6);
    zt = z - f * 0.06;
  }
  // torso: narrower at the waist, shoulders sloping to the neck; arms down the sides
  g.set(cloth, CODE.PERSON, seat);
  const hw = w / 2, wb = hw * 0.86;
  g.prismZ([-wb, y0, wb, y0, hw, y1 - 0.09, hw - 0.1, y1, -hw + 0.1, y1, -hw, y1 - 0.09], zt - 0.12, zt + 0.12, true);
  for (const sx of [-1, 1]) {
    const xa = x + sx * (hw - 0.005);
    g.box(Math.min(xa, xa + sx * 0.085), standing ? y0 - 0.06 : y0 + 0.04, zt - 0.06 + f * 0.03, Math.max(xa, xa + sx * 0.085), y1 - 0.07, zt + 0.06 + f * 0.03, 'bt');
  }
  // head on the shoulders: hair over the crown and down the back, or a cap with a peak
  g.set(skin, CODE.PERSON, seat);
  const yh = y1 - 0.01;
  g.cyl(x, yh, zt, 0.098, 0.22, 6, 'y', true);
  g.set(cap || hair, CODE.PERSON, seat);
  g.cyl(x, yh + 0.18, zt - f * 0.005, 0.105, cap ? 0.08 : 0.06, 6, 'y', true);
  if (cap) g.box(x - 0.08, yh + 0.18, Math.min(zt + f * 0.08, zt + f * 0.17), x + 0.08, yh + 0.2, Math.max(zt + f * 0.08, zt + f * 0.17), 'b');
  else g.box(x - 0.09, yh + 0.07, Math.min(zt - f * 0.02, zt - f * 0.105), x + 0.09, yh + 0.19, Math.max(zt - f * 0.02, zt - f * 0.105), 'b');
}

/** Bench with a backrest across `x0..x1` at z (passengers face -Z): seat height ys over deck yd. */
function bench(g, x0, x1, z, yd, ys, hex = 0x5a3d28) {
  g.set(hex, CODE.WOOD);
  g.box(x0, ys - 0.06, z - 0.22, x1, ys, z + 0.22, '');
  g.box(x0, ys, z + 0.2, x1, ys + 0.42, z + 0.25, '');
  g.set(0x3a3a3c, CODE.METAL);
  g.box(x0 + 0.05, yd, z - 0.05, x0 + 0.1, ys - 0.06, z + 0.05, 'bt');
  g.box(x1 - 0.1, yd, z - 0.05, x1 - 0.05, ys - 0.06, z + 0.05, 'bt');
}

/** A rail of posts and a top tube along a polyline of [x, z] at deck height yd, height h. */
function rail(g, pts, yd, h, every = 1.2, hex = 0xd9d9d4) {
  g.set(hex, CODE.METAL);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    g.beam(ax, yd + h, az, bx, yd + h, bz, 0.05);
    g.beam(ax, yd + h * 0.5, az, bx, yd + h * 0.5, bz, 0.03);
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(L / every));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      g.beam(ax + (bx - ax) * t, yd, az + (bz - az) * t, ax + (bx - ax) * t, yd + h, az + (bz - az) * t, 0.04);
    }
  }
}

/** Russian tricolour on a staff at (x, y, z): the cloth runs aft (+Z). */
function flag(g, x, y, z, size = 0.9, staff = 1.4) {
  g.set(0xcfcfcf, CODE.METAL);
  g.beam(x, y, z, x, y + staff, z, 0.04);
  const W = size * 1.5, H = size;
  const nu = 5, nv = 3;
  g.set(0xffffff, CODE.FLAG);
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv;
      const y0 = y + staff - H + v0 * H, y1 = y + staff - H + v1 * H;
      const quad = [[x, y0, z + u0 * W], [x, y0, z + u1 * W], [x, y1, z + u1 * W], [x, y1, z + u0 * W]];
      // both faces
      g.quad(quad[0], quad[1], quad[2], quad[3], 1, 0, 0, false, [u0, v0, u1, v0, u1, v1, u0, v1]);
      g.quad(quad[0], quad[1], quad[2], quad[3], -1, 0, 0, false, [u0, v0, u1, v0, u1, v1, u0, v1]);
    }
  }
}

/** Name boards on both bows: a quad on the hull side, `z0` forward end, `len` long, at height y. */
function names(g, hl, z0, len, y, h) {
  g.set(0xffffff, CODE.NAME);
  for (const side of [1, -1]) {
    const za = z0, zb = z0 + len;
    const xa = hl.halfAt(za) * side + side * 0.025, xb = hl.halfAt(zb) * side + side * 0.025;
    // starboard: text reads aft to bow (u 0 at the aft end); port: bow to aft
    const uv = side > 0 ? [1, 0, 0, 0, 0, 1, 1, 1] : [0, 0, 1, 0, 1, 1, 0, 1];
    g.quad([xa, y, za], [xb, y, zb], [xb, y + h, zb], [xa, y + h, za], side, 0, 0, false, uv);
  }
}

/** Tyre fenders hanging on the sides. */
function fenders(g, hl, zs, y) {
  g.set(0x141414, CODE.RUBBER);
  for (const z of zs) {
    const w = hl.halfAt(z);
    for (const side of [1, -1]) g.cyl(side * (w + 0.1), y - 0.22, z, 0.24, 0.16, 8, 'x', true);
  }
}

/**
 * A glazed house (saloon, cabin, wheelhouse): wall below the windows, a glass band with mullions, a cambered
 * roof. Footprint x in [-hw, hw], z in [z0, z1] (z0 forward). y0 floor/sill base, ys sill top, yr eaves, yc crown.
 */
function house(g, hw, z0, z1, y0, ys, yr, yc, o = {}) {
  const wallHex = o.wall ?? 0xf2f2ee;
  const roundFront = o.roundFront ?? 0;
  g.set(wallHex, o.wallCode ?? CODE.PLAIN);
  g.box(-hw, y0, z0, hw, ys, z1, 'bt');
  // glass band
  g.set(0x2a3440, o.glassCode ?? CODE.GLASS);
  const gi = 0.02;
  g.box(-hw + gi, ys, z0 + gi + roundFront, hw - gi, yr, z1 - gi, 'bt');
  if (roundFront > 0) {
    // raked front windows
    g.quad([-hw + gi, ys, z0 + gi], [hw - gi, ys, z0 + gi], [hw - gi, yr, z0 + gi + roundFront], [-hw + gi, yr, z0 + gi + roundFront], 0, 0.3, -1);
    g.tri(hw - gi, ys, z0 + gi, hw - gi, ys, z0 + gi + roundFront, hw - gi, yr, z0 + gi + roundFront, 1, 0, 0);
    g.tri(-hw + gi, ys, z0 + gi, -hw + gi, ys, z0 + gi + roundFront, -hw + gi, yr, z0 + gi + roundFront, -1, 0, 0);
  }
  // mullions
  g.set(o.frame ?? wallHex, CODE.PLAIN);
  const every = o.pitch ?? 1.25;
  const nz = Math.max(1, Math.round((z1 - z0 - roundFront) / every));
  for (let k = 0; k <= nz; k++) {
    const z = z0 + roundFront + ((z1 - z0 - roundFront) * k) / nz;
    for (const side of [1, -1]) g.box(side * hw - 0.05, ys, z - 0.05, side * hw + 0.05, yr, z + 0.05, 'bt');
  }
  const nx = Math.max(1, Math.round((2 * hw) / every));
  for (let k = 0; k <= nx; k++) {
    const x = -hw + (2 * hw * k) / nx;
    g.box(x - 0.05, ys, z1 - 0.05, x + 0.05, yr, z1 + 0.05, 'bt');
    if (!roundFront) g.box(x - 0.05, ys, z0 - 0.05, x + 0.05, yr, z0 + 0.05, 'bt');
  }
  // roof: cambered prism with an overhang
  g.set(o.roof ?? wallHex, o.roofCode ?? CODE.PLAIN);
  const ov = o.overhang ?? 0.08;
  const r = hw + ov;
  const prof = [-r, yr, -r * 0.6, yr + (yc - yr) * 0.75, 0, yc, r * 0.6, yr + (yc - yr) * 0.75, r, yr, r, yr - 0.08, -r, yr - 0.08];
  g.prismZ(prof, z0 - ov + (roundFront ? roundFront : 0), z1 + ov, true, false);
  if (o.bulbs) {
    for (let z = z0 + 0.4; z < z1; z += 0.9) for (const side of [1, -1]) g.lamp(CODE.BULB, side * (r - 0.05), yr - 0.12, z, 0.06);
  }
}

/** Navigation lights: port red, starboard green at (±x, y, z), white stern light at (0, ys, zs). */
function navLights(g, x, y, z, ys, zs, mast) {
  g.lamp(CODE.RED, -x, y, z);
  g.lamp(CODE.GREEN, x, y, z);
  g.lamp(CODE.WHITE, 0, ys, zs);
  if (mast) g.lamp(CODE.WHITE, 0, mast[0], mast[1]);
}

/* ------------------------------------------------------------------------------------------------------------
 * The vessels
 * ---------------------------------------------------------------------------------------------------------- */

function canalFontanka(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const fb = 1.0, deck = 0.45;
  const hl = hull(g, { L, B, fb, dr: t.draught, bow: 0.28, stern: 0.1, transom: 0.86, rake: 0.9, sheer: 0.18, deck, band: 0.3, flare: 0.04, sections: lod ? 8 : 16, deckColor: 0x7d6e5c });
  const hw = B / 2 - 0.22;
  // forward saloon, glazed, flat cambered roof (life.md 8.1)
  house(g, hw, -L / 2 + 2.6, -0.4, deck, 1.12, 1.98, t.height - 0.04, { roundFront: 0.5, pitch: 1.3, bulbs: lod === 0, overhang: 0.1 });
  // wheelhouse aft of the saloon, barely higher
  g.set(0xf2f2ee, CODE.PLAIN);
  house(g, 0.95, -0.4, 1.3, deck, 1.12, 2.02, t.height, { pitch: 0.9, overhang: 0.06 });
  // the foredeck in front of the saloon
  if (lod === 0) {
    rail(g, [[-0.9, -L / 2 + 1.0], [0, -L / 2 + 0.3], [0.9, -L / 2 + 1.0]], fb, 0.55);
    // benches aft, facing forward, aisle in the middle
    let seat = 1;
    const rows = [];
    for (let z = 2.2; z < L / 2 - 1.1; z += 0.86) rows.push(z);
    for (const z of rows) {
      const w = Math.min(hw, hl.halfAt(z) - 0.25);
      bench(g, -w, -0.4, z, deck, deck + 0.45);
      bench(g, 0.4, w, z, deck, deck + 0.45);
      for (const side of [-1, 1]) {
        const n = Math.max(1, Math.floor((w - 0.45) / 0.5));
        for (let k = 0; k < n; k++) {
          const x = side * (0.65 + k * ((w - 0.85) / Math.max(1, n - 1)));
          if (seat <= t.seats) person(g, x, deck + 0.45, z - 0.05, deck, seat++, rng);
        }
      }
    }
    // the guide standing at the front of the open deck, facing the passengers
    person(g, -0.6, 0, 1.75, deck, seat++, rng, -1, true);
    // skipper in the wheelhouse
    person(g, 0.3, 0, 0.6, deck, 999, rng, 1, true);
    rail(g, [[hw + 0.1, 1.5], [hw + 0.1, L / 2 - 0.8], [-hw - 0.1, L / 2 - 0.8], [-hw - 0.1, 1.5]], fb, 0.35, 1.6);
    fenders(g, hl, [-6, -2, 2, 6], fb);
    flag(g, 0, fb, L / 2 - 0.4, 0.55, t.height - fb - 0.08);
  }
  names(g, hl, -L / 2 + 1.3, 3.2, fb - 0.28, 0.24);
  navLights(g, hw + 0.05, 1.9, -0.3, fb + 1.2, L / 2 - 0.4);
  // the rider stands in the aisle between the last rows, looking over the heads
  return { deck, seatsFrom: 1, ride: [0, deck + 1.62, L / 2 - 1.9] };
}

function canalMoika(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const fb = 0.95, deck = 0.42;
  const hl = hull(g, { L, B, fb, dr: t.draught, bow: 0.3, stern: 0.1, transom: 0.84, rake: 0.8, sheer: 0.16, deck, band: 0.28, flare: 0.04, sections: lod ? 8 : 16, deckColor: 0x6e6152 });
  const hw = B / 2 - 0.2;
  // canopy on thin posts, the instance's canvas colour (CLOTH), flat camber
  const z0 = -L / 2 + 2.4, z1 = L / 2 - 2.2;
  g.set(0xffffff, CODE.CLOTH);
  const yr = t.height - 0.3, yc = t.height - 0.02;
  const r = hw + 0.05;
  g.prismZ([-r, yr, -r * 0.5, yr + (yc - yr) * 0.8, 0, yc, r * 0.5, yr + (yc - yr) * 0.8, r, yr, r, yr - 0.05, -r, yr - 0.05], z0, z1, true);
  if (lod === 0) {
    g.set(0xd9d9d4, CODE.METAL);
    for (let z = z0 + 0.3; z <= z1; z += 2.4) for (const side of [1, -1]) g.beam(side * (hw - 0.05), fb, z, side * (hw - 0.05), yr, z, 0.05);
    // string of warm bulbs under the canopy edge
    for (let z = z0 + 0.5; z < z1; z += 1.0) for (const side of [1, -1]) g.lamp(CODE.BULB, side * (hw - 0.1), yr - 0.1, z, 0.06);
    let seat = 1;
    for (let z = -L / 2 + 3.6; z < L / 2 - 3.2; z += 0.84) {
      const w = Math.min(hw, hl.halfAt(z) - 0.25);
      bench(g, -w, -0.35, z, deck, deck + 0.44, 0x4a3524);
      bench(g, 0.35, w, z, deck, deck + 0.44, 0x4a3524);
      for (const side of [-1, 1]) {
        const n = Math.max(1, Math.floor((w - 0.4) / 0.5));
        for (let k = 0; k < n; k++) {
          const x = side * (0.6 + k * ((w - 0.8) / Math.max(1, n - 1)));
          if (seat <= t.seats) person(g, x, deck + 0.44, z - 0.05, deck, seat++, rng);
        }
      }
    }
    person(g, 0.5, 0, -L / 2 + 2.9, deck, seat++, rng, -1, true);
    fenders(g, hl, [-5, -1.5, 2, 5.5], fb);
    flag(g, 0, fb, L / 2 - 0.35, 0.5, t.height - fb - 0.08);
  }
  // low wheelhouse at the stern
  house(g, 0.85, L / 2 - 2.2, L / 2 - 0.9, deck, 1.05, t.height - 0.35, t.height - 0.12, { pitch: 0.85, overhang: 0.05 });
  if (lod === 0) person(g, 0.2, 0, L / 2 - 1.5, deck, 999, rng, 1, true);
  names(g, hl, -L / 2 + 1.1, 2.6, fb - 0.26, 0.22);
  navLights(g, hw, yr - 0.15, z0 + 0.2, fb + 1.0, L / 2 - 0.35);
  // under the low canopy the rider sits on the step in the aisle behind the last row
  return { deck, ride: [0, deck + 1.3, L / 2 - 2.7] };
}

function launch(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const fb = 0.85, deck = 0.35;
  const hl = hull(g, { L, B, fb, dr: t.draught, bow: 0.4, stern: 0.08, transom: 0.85, rake: 0.6, sheer: 0.25, deck, band: 0.18, flare: 0.08, sections: lod ? 7 : 12, deckColor: 0x8a7458 });
  // cabin forward with a raked windscreen
  house(g, B / 2 - 0.3, -L / 2 + 1.6, -0.2, deck, 1.0, 1.5, t.height, { roundFront: 0.6, pitch: 0.9, overhang: 0.04 });
  if (lod === 0) {
    let seat = 1;
    g.set(0xe8e0d0, CODE.PLAIN);
    // cushioned U seat aft
    g.box(-B / 2 + 0.3, deck, L / 2 - 1.0, B / 2 - 0.3, deck + 0.42, L / 2 - 0.45, '');
    g.box(-B / 2 + 0.3, deck, 1.2, -B / 2 + 0.75, deck + 0.42, L / 2 - 1.0, '');
    g.box(B / 2 - 0.75, deck, 1.2, B / 2 - 0.3, deck + 0.42, L / 2 - 1.0, '');
    for (const [x, z, d] of [[-0.6, L / 2 - 0.75, 1], [0.0, L / 2 - 0.75, 1], [0.6, L / 2 - 0.75, 1], [-B / 2 + 0.55, 2.0, 1], [B / 2 - 0.55, 2.4, 1]]) {
      person(g, x, deck + 0.42, z, deck, seat++, rng, d);
    }
    g.set(0xe8e0d0, CODE.PLAIN);
    g.box(0.15, deck, 0.45, 0.75, deck + 0.5, 0.95, '');
    person(g, 0.45, deck + 0.5, 0.7, deck, 999, rng, 1);
    rail(g, [[-0.6, -L / 2 + 1.0], [0, -L / 2 + 0.3], [0.6, -L / 2 + 1.0]], fb, 0.35, 0.6);
    fenders(g, hl, [-1.5, 1.5], fb);
    flag(g, 0, fb, L / 2 - 0.2, 0.35, t.height - fb - 0.1);
  }
  names(g, hl, -L / 2 + 0.9, 1.6, fb - 0.2, 0.15);
  navLights(g, B / 2 - 0.3, 1.45, -0.4, t.height - 0.15, L / 2 - 0.2);
  return { deck, ride: [-0.6, deck + 0.42 + 0.75, L / 2 - 0.75] };
}

function runabout(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const fb = 0.75, deck = 0.3;
  const hl = hull(g, { L, B, fb, dr: t.draught, bow: 0.45, stern: 0.05, transom: 0.9, rake: 0.8, sheer: 0.12, deck, band: 0.06, flare: 0.05, sections: lod ? 7 : 12, hullCode: CODE.WOOD, hullHex: 0x7a3f1e, bandHex: 0xd8d0c0, bandCode: CODE.PLAIN, deckColor: 0x8a4a22 });
  // varnished foredeck over the bow
  g.set(0x8a4a22, CODE.WOOD);
  const zf = -0.6;
  g.quad([-hl.halfAt(zf), fb + 0.02, zf], [hl.halfAt(zf), fb + 0.02, zf], [0.05, fb + 0.18, -L / 2 + 0.3], [-0.05, fb + 0.18, -L / 2 + 0.3], 0, 1, 0);
  g.quad([-hl.halfAt(zf), fb + 0.02, zf], [-0.05, fb + 0.18, -L / 2 + 0.3], [-0.05, fb + 0.02, -L / 2 + 0.3], [-hl.halfAt(zf), fb - 0.2, zf], -1, 0.3, 0);
  g.quad([hl.halfAt(zf), fb + 0.02, zf], [0.05, fb + 0.18, -L / 2 + 0.3], [0.05, fb + 0.02, -L / 2 + 0.3], [hl.halfAt(zf), fb - 0.2, zf], 1, 0.3, 0);
  // windscreen
  g.set(0x2a3440, CODE.GLASS);
  const w = hl.halfAt(zf) - 0.05;
  g.quad([-w, fb, zf], [w, fb, zf], [w * 0.9, t.height - 0.05, zf + 0.35], [-w * 0.9, t.height - 0.05, zf + 0.35], 0, 0.3, -1);
  g.set(0xcfcfcf, CODE.METAL);
  g.beam(-w, fb, zf, -w * 0.9, t.height - 0.03, zf + 0.35, 0.04);
  g.beam(w, fb, zf, w * 0.9, t.height - 0.03, zf + 0.35, 0.04);
  if (lod === 0) {
    g.set(0xe8dcc0, CODE.PLAIN);
    g.box(-w + 0.1, deck, 0.4, w - 0.1, deck + 0.4, 0.95, '');
    g.box(-w + 0.1, deck, 2.2, w - 0.1, deck + 0.4, 2.75, '');
    let seat = 1;
    for (const [x, z] of [[-0.45, 0.75], [0.45, 0.75], [-0.5, 2.55], [0.0, 2.55], [0.5, 2.55]]) person(g, x, deck + 0.4, z, deck, seat++, rng);
    flag(g, 0, fb, L / 2 - 0.15, 0.35, 0.8);
  }
  names(g, hl, -L / 2 + 0.8, 1.4, fb - 0.17, 0.13);
  navLights(g, w, fb + 0.05, zf + 0.1, fb + 0.75, L / 2 - 0.15);
  return { deck, ride: [0.45, deck + 0.4 + 0.75, 2.55] };
}

function rib(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  // the rigid hull is low; the tubes carry the colour (instance band: grey, orange, black)
  hull(g, { L, B: B - 0.9, fb: 0.35, dr: t.draught, bow: 0.45, stern: 0.04, transom: 0.95, rake: 0.4, sheer: 0.15, deck: 0.35, band: 0.08, flare: 0.05, sections: lod ? 6 : 10, hullHex: 0x3a3e44, hullCode: CODE.PLAIN, bandHex: 0x3a3e44, bandCode: CODE.PLAIN, deckColor: 0x4a4e52 });
  // tubes: segments along each side, rising and closing at the bow
  g.set(0xffffff, CODE.BAND);
  const R = 0.27, segs = lod ? 4 : 6;
  const pts = [];
  for (let k = 0; k <= 7; k++) {
    const u = k / 7;
    const z = L / 2 - 0.1 - u * (L - 0.4);
    const tb = u > 0.55 ? (u - 0.55) / 0.45 : 0;
    const x = (B / 2 - R) * Math.pow(Math.cos((tb * Math.PI) / 2), 0.6);
    pts.push([x, 0.55 + 0.35 * tb * tb, z]);
  }
  for (const side of [1, -1]) {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      tube(g, [a[0] * side, a[1], a[2]], [b[0] * side, b[1], b[2]], R, segs);
    }
  }
  // console with a T-top
  g.set(0xe8e8e4, CODE.PLAIN);
  g.box(-0.45, 0.35, -0.3, 0.45, 1.15, 0.4, 'b');
  g.set(0x2a3440, CODE.GLASS);
  g.quad([-0.42, 1.15, -0.3], [0.42, 1.15, -0.3], [0.42, 1.4, -0.1], [-0.42, 1.4, -0.1], 0, 0.4, -1);
  if (lod === 0) {
    g.set(0x2a2a2e, CODE.PLAIN);
    g.box(-0.5, 0.35, 0.8, 0.5, 0.95, 1.4, '');
    g.box(-0.4, 0.35, 2.0, 0.4, 0.95, 2.5, '');
    let seat = 1;
    person(g, 0.0, 0.95, 0.95, 0.35, 999, rng, 1);
    for (const [x, ys, z] of [[0.0, 0.95, 2.25], [-0.9, 0.6, -1.4], [0.9, 0.6, -1.2], [-0.95, 0.6, 2.9], [0.95, 0.6, 2.9]]) person(g, x, ys, z, 0.35, seat++, rng);
    g.set(0xcfcfcf, CODE.METAL);
    g.beam(-0.1, 0.35, L / 2 - 0.3, -0.1, 1.45, L / 2 - 0.3, 0.05);
    flag(g, 0.0, 1.1, L / 2 - 0.3, 0.3, 0.35);
    // outboard engine
    g.set(0x1a1a1a, CODE.PLAIN);
    g.box(-0.3, 0.2, L / 2 - 0.05, 0.3, 1.05, L / 2 + 0.55, '');
  }
  navLights(g, 0.47, 1.0, -0.32, 1.45, L / 2 - 0.3);
  return { deck: 0.35, ride: [0.0, 0.95 + 0.75, 2.25] };
}

/** A tube (RIB pontoon) segment between two points. */
function tube(g, a, b, r, seg) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const L = Math.hypot(dx, dy, dz);
  const f = [dx / L, dy / L, dz / L];
  let p = [-f[2], 0, f[0]];
  const pl = Math.hypot(p[0], p[2]) || 1;
  p = [p[0] / pl, 0, p[2] / pl];
  const q = [f[1] * p[2] - f[2] * p[1], f[2] * p[0] - f[0] * p[2], f[0] * p[1] - f[1] * p[0]];
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const n0 = [p[0] * Math.cos(a0) + q[0] * Math.sin(a0), p[1] * Math.cos(a0) + q[1] * Math.sin(a0), p[2] * Math.cos(a0) + q[2] * Math.sin(a0)];
    const n1 = [p[0] * Math.cos(a1) + q[0] * Math.sin(a1), p[1] * Math.cos(a1) + q[1] * Math.sin(a1), p[2] * Math.cos(a1) + q[2] * Math.sin(a1)];
    const A0 = [a[0] + n0[0] * r, a[1] + n0[1] * r, a[2] + n0[2] * r];
    const A1 = [a[0] + n1[0] * r, a[1] + n1[1] * r, a[2] + n1[2] * r];
    const B0 = [b[0] + n0[0] * r, b[1] + n0[1] * r, b[2] + n0[2] * r];
    const B1 = [b[0] + n1[0] * r, b[1] + n1[1] * r, b[2] + n1[2] * r];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    g._triOriented(A0, A1, B1, n0, n1, n1, m[0], m[1], m[2]);
    g._triOriented(A0, B1, B0, n0, n1, n0, m[0], m[1], m[2]);
  }
}

function taxi(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const fb = 0.85, deck = 0.35;
  const hl = hull(g, { L, B, fb, dr: t.draught, bow: 0.38, stern: 0.07, transom: 0.88, rake: 0.7, sheer: 0.22, deck, band: 0.22, flare: 0.07, sections: lod ? 7 : 12, deckColor: 0x6a6a66 });
  // a long closed cabin, mostly glass, yellow trim (CLOTH: the instance accent)
  house(g, B / 2 - 0.25, -L / 2 + 2.0, L / 2 - 1.3, deck, 0.95, 1.7, t.height, { roundFront: 0.7, pitch: 1.0, overhang: 0.05, roof: 0xffffff, roofCode: CODE.CLOTH });
  if (lod === 0) {
    let seat = 1;
    for (const z of [-0.6, 0.5, 1.6, 2.7]) for (const x of [-0.65, 0.65]) person(g, x, deck + 0.42, z, deck, seat++, rng);
    person(g, 0.45, 0, -1.8, deck, 999, rng, 1, true);
    fenders(g, hl, [-2, 2], fb);
    flag(g, 0, fb, L / 2 - 0.25, 0.4, 0.9);
    // the taxi sign on the roof
    g.set(0xf2c21b, CODE.CLOTH);
    g.box(-0.4, 1.72, -L / 2 + 2.62, 0.4, t.height - 0.04, -L / 2 + 2.74, '');
  }
  names(g, hl, -L / 2 + 0.9, 1.8, fb - 0.2, 0.16);
  navLights(g, B / 2 - 0.25, 1.6, -L / 2 + 2.2, t.height - 0.15, L / 2 - 1.2);
  return { deck, ride: [0.65, deck + 0.42 + 0.75, 2.7] };
}

function nevaShip(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const fb = 1.25, deck = 1.25;
  const hl = hull(g, { L, B, fb, dr: t.draught, bow: 0.3, stern: 0.12, transom: 0.8, rake: 1.6, sheer: 0.45, deck, band: 0.35, flare: 0.06, sections: lod ? 9 : 16, deckColor: 0x8a8278 });
  const hw = B / 2 - 0.15;
  // main deck saloon with big windows
  house(g, hw, -L / 2 + 4.0, L / 2 - 2.5, deck, 1.6, 2.75, 2.95, { pitch: 1.4, overhang: 0.05, wall: 0xf2f2ee });
  // upper deck: open, benches, rails; wheelhouse forward
  const yu = 2.95;
  house(g, 1.4, -L / 2 + 4.6, -L / 2 + 7.4, yu, yu + 0.55, yu + 1.4, t.height - 0.05, { pitch: 0.9, roundFront: 0.35 });
  if (lod === 0) {
    rail(g, [[-hw, -L / 2 + 4.0], [-hw, L / 2 - 2.5], [hw, L / 2 - 2.5], [hw, -L / 2 + 4.0], [-hw, -L / 2 + 4.0]], yu, 0.95, 1.5);
    let seat = 1;
    for (let z = -L / 2 + 8.5; z < L / 2 - 3.5; z += 0.95) {
      bench(g, -hw + 0.3, -0.45, z, yu, yu + 0.45, 0x5a3d28);
      bench(g, 0.45, hw - 0.3, z, yu, yu + 0.45, 0x5a3d28);
      for (const x of [-2.2, -1.6, -1.0, 1.0, 1.6, 2.2]) if (seat <= t.seats) person(g, x, yu + 0.45, z - 0.05, yu, seat++, rng);
    }
    // bow rail, fenders, flag, the folding mast
    rail(g, [[-1.6, -L / 2 + 3.5], [0, -L / 2 + 1.0], [1.6, -L / 2 + 3.5]], fb + 0.45, 0.9);
    fenders(g, hl, [-9, -3, 3, 9], fb);
    flag(g, 0, yu, L / 2 - 2.7, 0.8, 1.5);
  }
  // blue band carries the name
  names(g, hl, -L / 2 + 2.5, 4.5, fb - 0.3, 0.27);
  navLights(g, 1.45, yu + 1.1, -L / 2 + 5.0, yu + 1.0, L / 2 - 2.6, [t.height - 0.15, -L / 2 + 6.0]);
  return { deck: yu, ride: [1.6, yu + 0.45 + 0.75, -L / 2 + 10.4] };
}

function banquet(g, t, lod, rng) {
  const L = t.length, B = t.beam;
  const fb = 1.2, deck = 1.2;
  const hl = hull(g, { L, B, fb, dr: t.draught, bow: 0.25, stern: 0.08, transom: 0.9, rake: 1.3, sheer: 0.35, deck, band: 0.32, flare: 0.04, sections: lod ? 8 : 14, deckColor: 0x8a8278 });
  const hw = B / 2 - 0.3;
  house(g, hw, -L / 2 + 4.5, L / 2 - 2.0, deck, 1.5, 2.75, 2.95, { pitch: 1.6, overhang: 0.1, roundFront: 0.6, bulbs: lod === 0, glassCode: CODE.WINDOW, wall: 0xf4f2ea });
  house(g, hw - 0.6, -L / 2 + 8.0, L / 2 - 5.0, 2.95, 3.2, 4.2, t.height - 0.02, { pitch: 1.6, overhang: 0.1, roundFront: 0.6, bulbs: lod === 0, glassCode: CODE.WINDOW, wall: 0xf4f2ea });
  if (lod === 0) {
    rail(g, [[-hw, -L / 2 + 4.5], [-hw, L / 2 - 2.0], [hw, L / 2 - 2.0], [hw, -L / 2 + 4.5]], 2.95, 0.95, 1.8);
    fenders(g, hl, [-10, -3, 4, 11], fb);
    flag(g, 0, 2.95, L / 2 - 2.2, 0.8, 1.4);
    let seat = 1;
    for (const [x, z] of [[-2.5, L / 2 - 3.5], [-1.8, L / 2 - 3.2], [2.2, L / 2 - 3.8], [3.0, -L / 2 + 6.5], [-3.0, -L / 2 + 7.0]]) person(g, x, 0, z, 2.95, seat++, rng, rng.chance(0.5) ? 1 : -1, true);
  }
  names(g, hl, -L / 2 + 2.0, 4.0, fb - 0.29, 0.25);
  navLights(g, hw - 0.5, 4.1, -L / 2 + 8.5, 3.5, L / 2 - 2.2, [t.height - 0.1, -L / 2 + 9.0]);
  return { deck: 2.95 };
}

function meteor(g, t, lod) {
  const L = t.length;
  const fb = 1.55, B = 6.0;
  // aluminium hull: white with a blue stripe (BAND); the stern deck open
  hull(g, { L, B, fb, dr: 1.2, bow: 0.42, stern: 0.06, transom: 0.92, rake: 2.6, sheer: 0.4, deck: fb, band: 0.45, flare: 0.1, sections: lod ? 9 : 16, deckColor: 0x9a9a96, bottom: 0x8a8f96 });
  // streamlined cabin: the nose rounded like an aircraft's, a long saloon with a band of windows
  const hw = B / 2 - 0.25;
  const z0 = -L / 2 + 6.5, z1 = L / 2 - 6.5;
  const yb = fb, yw0 = fb + 0.5, yw1 = fb + 1.55, yt = fb + 2.3;
  g.set(0xf0f0ec, CODE.PLAIN);
  g.box(-hw, yb, z0, hw, yw0, z1, 'bt');
  g.set(0x1e2a36, CODE.GLASS);
  g.box(-hw + 0.02, yw0, z0 + 0.02, hw - 0.02, yw1, z1, 'btf');
  g.set(0xf0f0ec, CODE.PLAIN);
  for (let z = z0 + 1.2; z < z1; z += 1.6) for (const s of [1, -1]) g.box(s * hw - 0.06, yw0, z - 0.12, s * hw + 0.06, yw1, z + 0.12, 'bt');
  // roof: rounded section
  const prof = [];
  for (let k = 0; k <= 8; k++) {
    const a = (k / 8) * Math.PI;
    prof.push(Math.cos(a) * (hw + 0.02), yw1 + Math.sin(a) * (yt - yw1));
  }
  g.prismZ(prof, z0, z1, true, true);
  // nose: rows of a half-ellipsoid from the saloon front forward
  const nn = lod ? 4 : 7;
  const ring = (k) => {
    const u = k / nn; // 0 at the saloon front, 1 at the tip
    const zz = z0 - u * 5.0;
    const sx = Math.cos((u * Math.PI) / 2) * 0.98 + 0.02;
    const pts = [];
    for (let m = 0; m <= 8; m++) {
      const a = (m / 8) * Math.PI;
      pts.push([Math.cos(a) * hw * sx, yb + (Math.sin(a) * (yt - yb) * (0.25 + 0.75 * sx)), zz]);
    }
    return pts;
  };
  for (let k = 0; k < nn; k++) {
    const A = ring(k), Bq = ring(k + 1);
    // windows in the upper middle of the nose
    for (let m = 0; m < 8; m++) {
      const glass = m >= 1 && m <= 6 && k < nn - 2 && k >= 0;
      g.set(glass ? 0x1e2a36 : 0xf0f0ec, glass ? CODE.GLASS : CODE.PLAIN);
      g.quad(A[m], A[m + 1], Bq[m + 1], Bq[m], 0, yb + 0.2, z0 + 3, true);
    }
  }
  // stern: open deck with a rail, the funnel-less engine hatch
  g.set(0xf0f0ec, CODE.PLAIN);
  g.box(-1.2, fb, z1, 1.2, fb + 0.9, z1 + 1.4, 'b');
  if (lod === 0) {
    rail(g, [[-hw, z1 + 0.3], [-hw, L / 2 - 0.6], [hw, L / 2 - 0.6], [hw, z1 + 0.3]], fb, 0.9);
    flag(g, 0, fb, L / 2 - 0.6, 0.8, 1.6);
  }
  // foils: bow foil, stern foil and their struts (below the hull)
  g.set(0x9aa0a6, CODE.METAL);
  const sp = t.beam / 2;
  for (const [zf, span, dy] of [[-L / 2 + 7, sp, -1.75], [L / 2 - 5.5, sp - 0.8, -1.7]]) {
    g.box(-span, dy - 0.08, zf - 0.6, span, dy + 0.08, zf + 0.6, '');
    for (const xs of [-span, -span * 0.35, span * 0.35, span]) {
      const xh = Math.sign(xs) * Math.min(Math.abs(xs), B / 2 - 0.4);
      g.beam(xs, dy, zf, xh, 0.2, zf, 0.16);
    }
  }
  navLights(g, hw, yt - 0.25, z0 + 0.5, fb + 1.6, L / 2 - 0.6, [t.height - 0.1, z0 + 2.0]);
  // the radar mast on the cabin roof
  g.set(0xd0d0d0, CODE.METAL);
  g.beam(0, yt - 0.05, z0 + 2.0, 0, t.height - 0.05, z0 + 2.0, 0.1);
  g.box(-0.8, t.height - 0.6, z0 + 1.9, 0.8, t.height - 0.5, z0 + 2.1, '');
  return { deck: fb };
}

function cargo(g, t, lod) {
  const L = t.length, B = t.beam;
  const fb = 4.5;
  hull(g, { L, B, fb, dr: t.draught, bow: 0.18, stern: 0.08, transom: 0.85, rake: 4.0, sheer: 1.2, deck: fb, band: 0.6, flare: 0.02, sections: lod ? 8 : 14, deckColor: 0x5a3a32, bottom: 0x5a1d1a });
  // hatch covers
  g.set(0x6a6e72, CODE.METAL);
  for (let z = -L / 2 + 16; z < L / 2 - 26; z += 15) g.box(-B / 2 + 1.2, fb, z, B / 2 - 1.2, fb + 1.3, z + 13.5, 'b');
  // white deckhouse aft, four storeys
  const z0 = L / 2 - 20, z1 = L / 2 - 6;
  for (let k = 0; k < 4; k++) {
    const y0 = fb + k * 2.6, hw = B / 2 - 0.6 - (k === 3 ? 1.2 : 0);
    g.set(0xf0f0ec, CODE.PLAIN);
    g.box(-hw, y0, z0 + k * 0.3, hw, y0 + 2.6, z1, k === 0 ? 'b' : 'b');
    g.set(0x1e2a36, CODE.WINDOW);
    g.box(-hw - 0.02, y0 + 1.2, z0 + k * 0.3 - 0.02, hw + 0.02, y0 + 2.0, z0 + k * 0.3 + 0.2, 'btrls');
  }
  // wheelhouse wings, funnel, foremast
  g.set(0xf0f0ec, CODE.PLAIN);
  g.box(-B / 2, fb + 10.2, z0 + 1, B / 2, fb + 10.4, z0 + 4, "");
  g.set(0x222222, CODE.PLAIN);
  g.box(-1.2, fb + 10.4, z1 - 3, 1.2, t.height, z1 - 0.5, 'b');
  g.set(0xd8d8d4, CODE.METAL);
  g.beam(0, fb + 0.5, -L / 2 + 6, 0, fb + 8, -L / 2 + 6, 0.3);
  navLights(g, B / 2, fb + 10.0, z0 + 2.5, fb + 3, L / 2 - 2, [fb + 8.1, -L / 2 + 6]);
  g.lamp(CODE.WHITE, 0, t.height - 1.2, z0 + 2.5, 0.3);
  return { deck: fb };
}

function tug(g, t, lod) {
  const L = t.length, B = t.beam;
  const fb = 1.4;
  hull(g, { L, B, fb, dr: t.draught, bow: 0.35, stern: 0.18, transom: 0.5, rake: 1.0, sheer: 0.6, deck: fb, band: 0.5, flare: 0.08, sections: lod ? 8 : 12, deckColor: 0x4a3a32, roundStern: true });
  g.set(0xf0f0ec, CODE.PLAIN);
  // a low harbour tug: the wheelhouse and funnel stay under the Palace Bridge's closed span (life.md 8.4)
  g.box(-2.0, fb, -4, 2.0, fb + 1.8, 2.5, 'b');
  house(g, 1.6, -3.5, -0.5, fb + 1.8, fb + 2.1, fb + 2.9, fb + 3.05, { pitch: 0.8 });
  g.set(0x1a1a1a, CODE.PLAIN);
  g.box(-0.6, fb + 1.8, 0.5, 0.6, t.height - 0.05, 1.8, 'b');
  g.set(0x141414, CODE.RUBBER);
  if (lod === 0) for (let z = -L / 2 + 2; z < L / 2 - 1; z += 2.5) for (const s of [1, -1]) g.cyl(s * (B / 2 + 0.05), fb - 0.5, z, 0.3, 0.3, 8, 'x', true);
  navLights(g, 1.65, fb + 2.7, -3.0, fb + 2.6, L / 2 - 1, [t.height - 0.1, -2]);
  g.set(0xd8d8d4, CODE.METAL);
  g.beam(0, fb + 3.05, -2, 0, t.height - 0.1, -2, 0.08);
  return { deck: fb };
}

function frigate(g, t, lod) {
  // the moored three-master (a restaurant replica): black-and-ochre wooden hull, stern castle, masts and yards
  const L = 46, B = t.beam;
  const fb = 3.2;
  hull(g, { L, B, fb, dr: t.draught, bow: 0.3, stern: 0.15, transom: 0.7, rake: 3.0, sheer: 1.6, deck: fb - 0.9, band: 0.7, flare: 0.1, sections: lod ? 8 : 16, hullHex: 0x1e1a16, hullCode: CODE.PLAIN, bandHex: 0xb8862e, bandCode: CODE.PLAIN, deckColor: 0x8a6a48, bulwarkHex: 0x5a3a22, capHex: 0x3a2412 });
  // stern castle with lit windows
  g.set(0x3a2a1e, CODE.WOOD);
  g.box(-B / 2 + 0.6, fb - 0.9, L / 2 - 9, B / 2 - 0.6, fb + 2.2, L / 2 - 0.6, 'b');
  g.set(0x2a2016, CODE.WINDOW);
  g.box(-B / 2 + 0.58, fb + 0.4, L / 2 - 8, B / 2 - 0.58, fb + 1.3, L / 2 - 0.58, 'btf');
  g.set(0xb8862e, CODE.PLAIN);
  g.box(-B / 2 + 0.5, fb + 2.2, L / 2 - 9.1, B / 2 - 0.5, fb + 2.4, L / 2 - 0.5, '');
  // bowsprit
  g.set(0x4a3420, CODE.WOOD);
  g.beam(0, fb + 1.0, -L / 2 + 1, 0, fb + 4.5, -L / 2 - 11, 0.45);
  // masts and yards
  const masts = [[-L / 2 + 11, 30], [-1, t.height - fb], [L / 2 - 12, 24]];
  for (const [z, h] of masts) {
    g.set(0x4a3420, CODE.WOOD);
    g.cyl(0, fb - 0.9, z, 0.38, h, lod ? 6 : 8, 'y', false);
    if (lod === 0) {
      for (const [f, w] of [[0.35, 9.5], [0.58, 8], [0.78, 6], [0.93, 4]]) {
        g.set(0x4a3420, CODE.WOOD);
        g.cyl(-w, fb - 0.9 + h * f, z, 0.16, 2 * w, 6, 'x', false);
        // furled sail along the yard
        g.set(0xd8cfb8, CODE.CLOTH);
        g.cyl(-w * 0.95, fb - 0.9 + h * f - 0.22, z + 0.15, 0.22, 1.9 * w, 6, 'x', false);
      }
      g.set(0x4a3420, CODE.WOOD);
      g.box(-1.6, fb - 0.9 + h * 0.36, z - 1.4, 1.6, fb - 0.9 + h * 0.36 + 0.15, z + 1.4, '');
      // shrouds
      g.set(0x2a2418, CODE.PLAIN);
      for (const s of [1, -1]) for (let k = -1; k <= 1; k++) g.beam(s * (B / 2 - 0.2), fb, z + k * 1.1, s * 0.4, fb - 0.9 + h * 0.75, z, 0.05);
    }
  }
  if (lod === 0) {
    g.set(0x2a2418, CODE.PLAIN);
    g.beam(0, fb - 0.9 + 30 * 0.97, -L / 2 + 11, 0, fb + 4.2, -L / 2 - 10, 0.05);
    g.beam(0, fb - 0.9 + (t.height - fb) * 0.97, -1, 0, fb - 0.9 + 30 * 0.93, -L / 2 + 11, 0.05);
    g.beam(0, fb - 0.9 + 24 * 0.97, L / 2 - 12, 0, fb - 0.9 + (t.height - fb) * 0.9, -1, 0.05);
    for (let z = -L / 2 + 6; z < L / 2 - 10; z += 1.6) for (const s of [1, -1]) g.lamp(CODE.BULB, s * (B / 2 - 0.3), fb + 0.15, z, 0.08);
    flag(g, 0, fb + 2.4, L / 2 - 0.8, 1.4, 4.5);
  }
  return { deck: fb - 0.9 };
}

function restaurant(g, t, lod) {
  const L = t.length, B = t.beam;
  const fb = 1.3;
  hull(g, { L, B, fb, dr: t.draught, bow: 0.12, stern: 0.06, transom: 0.95, rake: 1.5, sheer: 0.2, deck: fb, band: 0.3, flare: 0.02, sections: lod ? 6 : 10, hullHex: 0x1f2a44, hullCode: CODE.PLAIN, bandHex: 0xc9a54a, bandCode: CODE.PLAIN, deckColor: 0x6a5a48 });
  const hw = B / 2 - 0.5;
  house(g, hw, -L / 2 + 5, L / 2 - 3, fb, fb + 0.6, fb + 3.0, fb + 3.2, { pitch: 1.8, overhang: 0.4, glassCode: CODE.WINDOW, wall: 0xe8e0cc, roof: 0x3a4a3a, bulbs: lod === 0 });
  house(g, hw - 1.5, -L / 2 + 9, L / 2 - 8, fb + 3.2, fb + 3.6, fb + 5.6, t.height, { pitch: 1.8, overhang: 0.3, glassCode: CODE.WINDOW, wall: 0xe8e0cc, roof: 0x3a4a3a, bulbs: lod === 0 });
  if (lod === 0) {
    rail(g, [[-hw - 0.2, -L / 2 + 5], [-hw - 0.2, L / 2 - 3], [hw + 0.2, L / 2 - 3], [hw + 0.2, -L / 2 + 5]], fb + 3.2, 1.0, 1.6);
    flag(g, 0, fb + 3.2, -L / 2 + 6.5, 1.0, 3.0);
  }
  return { deck: fb };
}

function cruise(g, t, lod) {
  const L = t.length, B = t.beam;
  const fb = 3.6;
  hull(g, { L, B, fb, dr: t.draught, bow: 0.2, stern: 0.07, transom: 0.9, rake: 4.5, sheer: 0.9, deck: fb, band: 0.8, flare: 0.03, sections: lod ? 8 : 14, hullHex: 0xf4f4f0, hullCode: CODE.PLAIN, bandHex: 0x1d3f8a, bandCode: CODE.PLAIN, deckColor: 0x8a8278 });
  // hull windows (portholes row)
  g.set(0x1e2a36, CODE.WINDOW);
  for (const s of [1, -1]) g.box(s * (B / 2) - 0.03, 1.8, -L / 2 + 22, s * (B / 2) + 0.03, 2.6, L / 2 - 10, 'btfr');
  // three decks of cabins
  for (let k = 0; k < 3; k++) {
    const y0 = fb + k * 2.8, hw = B / 2 - 0.4 - k * 0.4;
    const z0 = -L / 2 + 18 + k * 3, z1 = L / 2 - 8 - k * 4;
    g.set(0xf4f4f0, CODE.PLAIN);
    g.box(-hw, y0, z0, hw, y0 + 2.8, z1, 'b');
    g.set(0x1e2a36, CODE.WINDOW);
    for (const s of [1, -1]) g.box(s * hw - 0.03, y0 + 1.0, z0 + 0.5, s * hw + 0.03, y0 + 2.2, z1 - 0.5, 'btfr');
    g.box(-hw + 0.5, y0 + 1.0, z0 - 0.03, hw - 0.5, y0 + 2.2, z0 + 0.03, 'btrls');
  }
  // wheelhouse, funnel
  g.set(0xf4f4f0, CODE.PLAIN);
  g.box(-B / 2, fb + 8.4, -L / 2 + 22, B / 2, fb + 10.6, -L / 2 + 26, 'b');
  g.set(0x1e2a36, CODE.GLASS);
  g.box(-B / 2 + 0.3, fb + 9.2, -L / 2 + 21.97, B / 2 - 0.3, fb + 10.3, -L / 2 + 22.03, 'btrls');
  g.set(0x1d3f8a, CODE.PLAIN);
  g.box(-1.6, fb + 8.4, L / 2 - 30, 1.6, t.height, L / 2 - 24, 'b');
  if (lod === 0) {
    for (let z = -L / 2 + 20; z < L / 2 - 14; z += 2.0) for (const s of [1, -1]) g.lamp(CODE.BULB, s * (B / 2 - 1.3), fb + 8.5, z, 0.09);
    flag(g, 0, fb, L / 2 - 1.5, 1.2, 4.0);
  }
  navLights(g, B / 2, fb + 9.8, -L / 2 + 24, fb + 3, L / 2 - 1.5, [t.height - 0.2, -L / 2 + 24]);
  return { deck: fb };
}

function pontoon(g, t, lod) {
  // a landing pontoon (street.md 7.4): a dark steel float, a deck, rails, a canvas tent with the ticket window
  const L = t.length, B = t.beam;
  g.set(0x2a2e33, CODE.PLAIN);
  g.box(-B / 2, -0.5, -L / 2, B / 2, 0.45, L / 2, 'b');
  g.set(0x6a5a4a, CODE.DECK);
  g.box(-B / 2 + 0.05, 0.45, -L / 2 + 0.05, B / 2 - 0.05, 0.5, L / 2 - 0.05, 'b');
  // fenders on the water side (+X)
  g.set(0x141414, CODE.RUBBER);
  for (let z = -L / 2 + 1.5; z < L / 2; z += 3) g.cyl(B / 2 + 0.12, 0.05, z, 0.22, 0.15, 8, 'x', true);
  // tent: posts and a pitched canvas roof (CLOTH: instance accent)
  const z0 = -L / 2 + 3, z1 = L / 2 - 3;
  g.set(0xd8d8d4, CODE.METAL);
  for (const z of [z0, (z0 + z1) / 2, z1]) for (const x of [-B / 2 + 0.3, B / 2 - 0.3]) g.beam(x, 0.5, z, x, 2.5, z, 0.07);
  g.set(0xffffff, CODE.CLOTH);
  g.prismZ([-B / 2 + 0.1, 2.45, 0, 3.0, B / 2 - 0.1, 2.45, B / 2 - 0.1, 2.3, -B / 2 + 0.1, 2.3], z0 - 0.4, z1 + 0.4, true);
  // the kiosk with its window on the bank side
  g.set(0xe8e2d0, CODE.PLAIN);
  g.box(-B / 2 + 0.2, 0.5, z0 + 0.4, -B / 2 + 1.6, 2.3, z0 + 2.2, 'b');
  g.set(0x1e2a36, CODE.WINDOW);
  g.box(-B / 2 + 1.58, 1.2, z0 + 0.7, -B / 2 + 1.62, 1.9, z0 + 1.9, 'btfrl');
  if (lod === 0) {
    rail(g, [[B / 2 - 0.1, -L / 2 + 0.2], [-B / 2 + 0.1, -L / 2 + 0.2], [-B / 2 + 0.1, L / 2 - 0.2], [B / 2 - 0.1, L / 2 - 0.2]], 0.5, 1.0, 1.4, 0x3a3e44);
    // a bench under the tent
    bench(g, -B / 2 + 0.3, -B / 2 + 0.75, (z0 + z1) / 2 + 1.5, 0.5, 0.95);
    for (let z = z0; z <= z1; z += 1.2) g.lamp(CODE.BULB, B / 2 - 0.3, 2.35, z, 0.07);
  }
  return { deck: 0.5 };
}

function stage(g, t, lod) {
  // the bigger Neva floating stage: a steel float, a deck house with a long roof
  const L = t.length, B = t.beam;
  g.set(0x30353a, CODE.PLAIN);
  g.box(-B / 2, -0.7, -L / 2, B / 2, 0.75, L / 2, 'b');
  g.set(0x6a5a4a, CODE.DECK);
  g.box(-B / 2 + 0.05, 0.75, -L / 2 + 0.05, B / 2 - 0.05, 0.8, L / 2 - 0.05, 'b');
  g.set(0x141414, CODE.RUBBER);
  for (let z = -L / 2 + 1.5; z < L / 2; z += 3) g.cyl(B / 2 + 0.14, 0.3, z, 0.26, 0.18, 8, 'x', true);
  g.set(0xe8e2d0, CODE.PLAIN);
  g.box(-B / 2 + 0.3, 0.8, -L / 2 + 4, -B / 2 + 2.6, 3.2, L / 2 - 4, 'b');
  g.set(0x1e2a36, CODE.WINDOW);
  g.box(-B / 2 + 2.58, 1.6, -L / 2 + 5, -B / 2 + 2.62, 2.7, L / 2 - 5, 'btfrl');
  g.set(0xffffff, CODE.CLOTH);
  g.prismZ([-B / 2, 3.2, B / 2 - 0.2, 3.5, B / 2 - 0.2, 3.35, -B / 2, 3.05], -L / 2 + 2, L / 2 - 2, true);
  g.set(0xd8d8d4, CODE.METAL);
  for (let z = -L / 2 + 2.5; z < L / 2 - 2; z += 4) g.beam(B / 2 - 0.4, 0.8, z, B / 2 - 0.4, 3.4, z, 0.08);
  if (lod === 0) {
    rail(g, [[B / 2 - 0.1, -L / 2 + 0.2], [-B / 2 + 0.1, -L / 2 + 0.2]], 0.8, 1.0, 1.4, 0x3a3e44);
    rail(g, [[-B / 2 + 0.1, L / 2 - 0.2], [B / 2 - 0.1, L / 2 - 0.2]], 0.8, 1.0, 1.4, 0x3a3e44);
    for (let z = -L / 2 + 2.5; z <= L / 2 - 2.5; z += 1.5) g.lamp(CODE.BULB, B / 2 - 0.4, 3.25, z, 0.08);
  }
  return { deck: 0.8 };
}

const BUILDERS = {
  fontanka: canalFontanka,
  moika: canalMoika,
  launch,
  runabout,
  rib,
  taxi,
  neva: nevaShip,
  banquet,
  meteor,
  cargo,
  tug,
  frigate,
  restaurant,
  cruise,
  pontoon,
  stage,
};

/**
 * @typedef {Object} VesselModel
 * @property {Float32Array} position @property {Float32Array} normal @property {Float32Array} color
 * @property {Float32Array} uv @property {Float32Array} aux @property {number} triangles
 * @property {Float32Array} lights `[x, y, z, kind]` per lamp (0 red, 1 green, 2 white, 3 warm bulb)
 * @property {number} deck deck height of the passengers
 * @property {number[]|null} ride where a rider sits `[x, eye y, z]` (local), or null
 * @property {number} seats passengers drawn (seat numbers 1..seats)
 */

/**
 * Build the model of a vessel type at a level of detail.
 * @param {import('./types.js').VesselType} t
 * @param {number} lod 0 close, 1 far
 * @returns {VesselModel}
 */
export function buildModel(t, lod = 0) {
  const g = new Soup();
  const rng = new Rng(seedFrom('boat-model', t.id));
  const fn = BUILDERS[t.id];
  if (!fn) throw new Error(`no model for vessel type ${t.id}`);
  const info = fn(g, t, lod, rng) || {};
  const out = g.pack();
  // count seats actually placed
  let seats = 0;
  for (let i = 1; i < out.aux.length; i += 2) if (out.aux[i - 1] === CODE.PERSON && out.aux[i] < 999) seats = Math.max(seats, out.aux[i]);
  // the passenger whose place a rider takes (hidden while the player rides)
  let rideSeat = 0;
  if (info.ride) {
    const sum = new Map();
    for (let v = 0; v < out.aux.length / 2; v++) {
      if (out.aux[v * 2] !== CODE.PERSON || out.aux[v * 2 + 1] >= 999) continue;
      const k = out.aux[v * 2 + 1];
      const e = sum.get(k) || [0, 0, 0];
      e[0] += out.position[v * 3];
      e[1] += out.position[v * 3 + 2];
      e[2]++;
      sum.set(k, e);
    }
    let bd = Infinity;
    for (const [k, e] of sum) {
      const d = Math.hypot(e[0] / e[2] - info.ride[0], e[1] / e[2] - info.ride[2]);
      if (d < bd) (bd = d), (rideSeat = k);
    }
    if (bd > 0.45) rideSeat = 0;
  }
  return { ...out, deck: info.deck ?? 0.5, ride: info.ride || null, seats, rideSeat };
}
