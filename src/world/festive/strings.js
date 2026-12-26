/**
 * The light strings of the New Year decoration as data (DOM-free, pure): a set of quadratic curves, each carrying a
 * lighting style, drawn by festive/batch.js in one instanced draw. Garlands, rope-light figures, nets, icicle
 * curtains and their unlit support wires are all curves of this set.
 *
 * One curve is `CURVE` floats:
 *
 *   0 ax ay az   start (world metres)      3 u0     metres already run along the string (keeps the bulbs in step)
 *   4 cx cy cz   control point             7 style  `LIGHT` code + 16 x `FX` code
 *   8 bx by bz   end                      11 len    length of the curve, metres
 *  12 r g b      linear light colour      15 w      phase 0..1, or the height of a NET / CURTAIN, metres
 *
 * Curves come in clusters (one figure, one span, one tree): `CLUSTER` floats each, so that the draw list is built by
 * copying ranges: x, y, z, radius, first curve, curves of the outline, curves in all (the rest is the fine work, drawn
 * near by only), spare.
 */

export const CURVE = 16;
export const CLUSTER = 8;

/** What hangs on a curve. The shader's table is `STYLE` below, in this order. */
export const LIGHT = Object.freeze({
  WIRE: 0, // a bare support wire
  MICRO: 1, // a string of tiny diodes on a thin dark cord
  BULB: 2, // a festoon: round lamps on a cable
  ROPE: 3, // rope light on a wire frame: a line of light
  TUBE: 4, // a white plastic tube lit from within
  BIG: 5, // the large lamps of the great tree
  NET: 6, // a light net hanging from the curve, `w` metres deep
  CURTAIN: 7, // icicle strings of unequal length hanging from the curve, `w` metres at the most
  FRAME: 8, // a painted metal bar, unlit
});

/** How it burns. */
export const FX = Object.freeze({
  STEADY: 0,
  TWINKLE: 1, // each lamp swells and fades on its own, slowly
  SPARKLE: 2, // steady, with single lamps flashing
  METEOR: 3, // a drop of light runs down the string
});

/**
 * Style table: pitch of the lamps, radius of a lamp, radius of the cord (metres), strength of the light.
 * The sizes follow the photographs of 2024/25 and 2025/26 as far as they can be measured there [E].
 */
export const STYLE = Object.freeze([
  /* WIRE    */ [1, 0, 0.0035, 0],
  /* MICRO   */ [0.09, 0.007, 0.0022, 26],
  /* BULB    */ [0.4, 0.026, 0.004, 16],
  /* ROPE    */ [0.036, 0.013, 0.009, 4.2],
  /* TUBE    */ [0.05, 0.024, 0.021, 1.35],
  /* BIG     */ [0.62, 0.06, 0.006, 15],
  /* NET     */ [0.14, 0.009, 0.0012, 60],
  /* CURTAIN */ [0.14, 0.008, 0.0016, 24],
  /* FRAME   */ [1, 0, 0.016, 0],
]);

/** Linear light colours, seen in the photographs: warm gold on Nevsky, cooler white on the arches and trees. */
export const HUE = Object.freeze({
  gold: [1.0, 0.62, 0.13],
  warm: [1.0, 0.7, 0.38],
  white: [1.0, 0.9, 0.74],
  cool: [0.72, 0.86, 1.0],
  blue: [0.16, 0.38, 1.0],
  red: [1.0, 0.06, 0.04],
  green: [0.12, 1.0, 0.28],
  pink: [1.0, 0.32, 0.5],
  none: [0, 0, 0],
});

export class StringSet {
  constructor() {
    /** @type {number[]} */
    this.f = [];
    /** @type {number[]} */
    this.cl = [];
    /** Written with every cluster (the site it belongs to). */
    this.tag = -1;
    this._u = 0;
    this._st = { style: LIGHT.ROPE, color: HUE.gold, fx: FX.STEADY, w: 0 };
    this._o = [0, 0, 0, 1, 0, 1]; // x, y, z, cos, sin, scale of the local frame
    this._c = null;
  }

  /** Curves so far. */
  get count() {
    return this.f.length / CURVE;
  }

  /**
   * The frame of what follows: local x, y, z (x along the given yaw, y up, z to its right-hand side as in three.js) at
   * a world point. `yaw` turns about y like `Object3D.rotation.y`.
   */
  frame(x, y, z, yaw = 0, scale = 1) {
    this._o = [x, y, z, Math.cos(yaw), Math.sin(yaw), scale];
    return this;
  }

  /** A local point in the world. */
  p(x, y, z) {
    const o = this._o;
    const s = o[5];
    return [o[0] + (x * o[3] + z * o[4]) * s, o[1] + y * s, o[2] + (-x * o[4] + z * o[3]) * s];
  }

  /** Set the pen: style, colour, effect, `w` (phase or height). */
  pen(style, color, fx = FX.STEADY, w = 0) {
    this._st = { style, color, fx, w };
    this._u = 0;
    return this;
  }

  /** Begin a cluster; every curve belongs to one. */
  begin() {
    this.end();
    this._c = { start: this.count, main: -1 };
    return this;
  }

  /** What follows in the cluster is fine work, left out from afar. */
  detail() {
    if (this._c && this._c.main < 0) this._c.main = this.count - this._c.start;
    return this;
  }

  end() {
    const c = this._c;
    this._c = null;
    if (!c) return this;
    const n = this.count - c.start;
    if (!n) return this;
    let x0 = Infinity;
    let y0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let z1 = -Infinity;
    for (let k = 0; k < n; k++) {
      const o = (c.start + k) * CURVE;
      for (const q of [0, 8]) {
        x0 = Math.min(x0, this.f[o + q]);
        x1 = Math.max(x1, this.f[o + q]);
        y0 = Math.min(y0, this.f[o + q + 1]);
        y1 = Math.max(y1, this.f[o + q + 1]);
        z0 = Math.min(z0, this.f[o + q + 2]);
        z1 = Math.max(z1, this.f[o + q + 2]);
      }
    }
    this.cl.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, c.start, c.main < 0 ? n : c.main, n, this.tag);
    return this;
  }

  /** One quadratic curve a - c - b in local coordinates. */
  curve(a, c, b) {
    const A = this.p(a[0], a[1], a[2]);
    const C = this.p(c[0], c[1], c[2]);
    const B = this.p(b[0], b[1], b[2]);
    return this.world(A, C, B);
  }

  /** The same in world coordinates. */
  world(A, C, B) {
    const chord = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    const legs = Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]) + Math.hypot(B[0] - C[0], B[1] - C[1], B[2] - C[2]);
    const len = (2 * chord + legs) / 3;
    if (!(len > 1e-4)) return this;
    const s = this._st;
    this.f.push(A[0], A[1], A[2], this._u, C[0], C[1], C[2], s.style + 16 * s.fx, B[0], B[1], B[2], len, s.color[0], s.color[1], s.color[2], s.w);
    this._u += len;
    return this;
  }

  line(a, b) {
    return this.curve(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b);
  }

  /** A string hanging between two points, `sag` metres lower in the middle. */
  sag(a, b, sag) {
    return this.curve(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 2 * sag / this._o[5], (a[2] + b[2]) / 2], b);
  }

  /** Straight pieces through points. */
  poly(pts, closed = false) {
    for (let k = 0; k + 1 < pts.length; k++) this.line(pts[k], pts[k + 1]);
    if (closed && pts.length > 2) this.line(pts[pts.length - 1], pts[0]);
    return this;
  }

  /** A smooth line that starts at the first point, ends at the last and is drawn towards those between. */
  smooth(pts) {
    const n = pts.length;
    if (n < 3) return n === 2 ? this.line(pts[0], pts[1]) : this;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    let from = pts[0];
    for (let k = 1; k < n - 1; k++) {
      const to = k === n - 2 ? pts[n - 1] : mid(pts[k], pts[k + 1]);
      this.curve(from, pts[k], to);
      from = to;
    }
    return this;
  }

  /**
   * An arc of an ellipse about `c` in the plane of the unit vectors `u`, `v`, from angle a0 to a1 (radians), in
   * pieces of at most 90 degrees.
   */
  arc(c, u, v, ru, rv, a0 = 0, a1 = Math.PI * 2, pieces = 0) {
    const n = pieces || Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-6));
    const at = (a, k = 1) => {
      const p = Math.cos(a) * ru * k;
      const q = Math.sin(a) * rv * k;
      return [c[0] + u[0] * p + v[0] * q, c[1] + u[1] * p + v[1] * q, c[2] + u[2] * p + v[2] * q];
    };
    const d = (a1 - a0) / n;
    const k = 1 / Math.max(0.2, Math.cos(d / 2));
    // (a quadratic through the tangents bulges a little beyond the circle: draw the control in by a hair)
    const kk = 1 + (k - 1) * 0.94;
    for (let q = 0; q < n; q++) this.curve(at(a0 + q * d), at(a0 + (q + 0.5) * d, kk), at(a0 + (q + 1) * d));
    return this;
  }

  /** A string wound round a vertical axis at (x, z) from y0 to y1, radius r0 to r1, `turns` turns. */
  helix(x, z, y0, y1, r0, r1, turns, a0 = 0, perTurn = 3) {
    const n = Math.max(1, Math.round(Math.abs(turns) * perTurn));
    const d = (turns * Math.PI * 2) / n;
    const k = 1 / Math.max(0.3, Math.cos(d / 2));
    const at = (t, a, s) => {
      const r = (r0 + (r1 - r0) * t) * s;
      return [x + Math.cos(a) * r, y0 + (y1 - y0) * t, z + Math.sin(a) * r];
    };
    for (let q = 0; q < n; q++) this.curve(at(q / n, a0 + q * d, 1), at((q + 0.5) / n, a0 + (q + 0.5) * d, k), at((q + 1) / n, a0 + (q + 1) * d, 1));
    return this;
  }

  /** @returns {{curves: Float32Array, clusters: Float32Array}} */
  finish() {
    this.end();
    return { curves: Float32Array.from(this.f), clusters: Float32Array.from(this.cl) };
  }
}

/**
 * Copy a finished set moved to another place: for figures repeated along a street.
 * @param {{curves: Float32Array, clusters: Float32Array}} set
 * @param {Float32Array} out curves @param {number} at curve offset in `out`
 */
export function placeCurves(set, out, at, x, y, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const S = set.curves;
  out.set(S, at * CURVE);
  for (let k = 0; k < S.length; k += CURVE) {
    const o = at * CURVE + k;
    for (let q = 0; q < 12; q += 4) {
      const px = S[k + q];
      const pz = S[k + q + 2];
      out[o + q] = x + px * c + pz * s;
      out[o + q + 1] = y + S[k + q + 1];
      out[o + q + 2] = z - px * s + pz * c;
    }
  }
  return at + S.length / CURVE;
}
