/**
 * A relief worked on a board: the height of the bronze over the ground of the panel, on a grid of a few millimetres. The
 * modeller's order holds here too: the ground first, then what lies on it, the figures last; and cloth is a mass on which
 * folds are drawn one after another. What is round for itself (a head, a hand) is a field of scripts/horse-tamers, pressed
 * flat into the board (`cast`).
 *
 * Frame: metres, x to the right of the middle, y up from the lower edge, z out of the wall. Every tool works in the current
 * place (`place`): a frame with its own origin, turn, size, height above the ground and flatness.
 */
import { spline, hash, noise3, smoothstep, M3 } from '../../horse-tamers/lib/sdf.js';

const D = Math.PI / 180;
export { spline, hash, noise3, smoothstep, M3 };

/** Distance to a polygon `[[x, y], ...]`, positive inside. */
export function inside(P, x, y) {
  let d2 = Infinity, odd = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0], ay = P[j][1], ex = P[i][0] - ax, ey = P[i][1] - ay, wx = x - ax, wy = y - ay;
    let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = wx - ex * t, qy = wy - ey * t, q = qx * qx + qy * qy;
    if (q < d2) d2 = q;
    if ((ay > y) !== (P[i][1] > y) && x < ((P[i][0] - ax) * (y - ay)) / (P[i][1] - ay) + ax) odd = !odd;
  }
  return odd ? Math.sqrt(d2) : -Math.sqrt(d2);
}

/** A closed curve through points, `n` samples between two. */
export function loop(P, n = 6) {
  const out = [], m = P.length;
  for (let i = 0; i < m; i++) {
    const a = P[(i + m - 1) % m], b = P[i], c = P[(i + 1) % m], d = P[(i + 2) % m];
    if (b[2] === 0) { out.push(b.slice(0, 2)); if (c[2] === 0) continue; } // a corner: [x, y, 0]
    for (let k = b[2] === 0 ? 1 : 0; k < n; k++) {
      const t = k / n, A = b[2] === 0 ? b : a, E = c[2] === 0 ? c : d;
      out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - A[q]) * t + (2 * A[q] - 5 * b[q] + 4 * c[q] - E[q]) * t * t + (3 * b[q] - A[q] - 3 * c[q] + E[q]) * t * t * t)));
    }
  }
  return out;
}

export class Board {
  constructor({ w, h, cell }) {
    this.w = w; this.h = h; this.c = cell;
    this.nx = Math.round(w / cell) + 1; this.ny = Math.round(h / cell) + 1;
    this.z = new Float32Array(this.nx * this.ny);
    this.stack = [{ x: 0, y: 0, a: 1, b: 0, s: 1, m: 1, z: 0, k: 1 }];
  }

  get T() { return this.stack[this.stack.length - 1]; }

  /** Work in a place of its own: `{ x, y, rot (degrees, anticlockwise), s, mirror, z (over the ground), k (flatness) }`. */
  place(o, fn) {
    const T = this.T, r = (o.rot || 0) * D, c = Math.cos(r), s = Math.sin(r), q = this.out(o.x || 0, o.y || 0);
    this.stack.push({ x: q[0], y: q[1], a: T.a * c - T.m * T.b * s, b: T.b * c + T.m * T.a * s, s: T.s * (o.s || 1), m: T.m * (o.mirror ? -1 : 1), z: T.z + (o.z || 0) * T.s * T.k, k: T.k * (o.k || 1) });
    fn(this);
    this.stack.pop();
    return this;
  }

  /** A point of the place on the board. (x axis = m (a, b), y axis = (-b, a).) */
  out(u, v) { const T = this.T, p = u * T.s * T.m, q = v * T.s; return [T.x + p * T.a - q * T.b, T.y + p * T.b + q * T.a]; }

  /** The height already there, over the ground of the place, in its own units. */
  at(u, v) {
    const T = this.T, [x, y] = this.out(u, v), i = Math.round((x + this.w / 2) / this.c), j = Math.round(y / this.c);
    return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? 0 : (this.z[j * this.nx + i] - T.z) / (T.s * T.k);
  }

  /** Every cell of a box of the place: `fn(u, v, index)`. */
  each(b, fn) {
    const T = this.T, C = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([u, v]) => this.out(u, v));
    const X = C.map((p) => p[0]), Y = C.map((p) => p[1]), c = this.c;
    const i0 = Math.max(0, Math.floor((Math.min(...X) + this.w / 2) / c)), i1 = Math.min(this.nx - 1, Math.ceil((Math.max(...X) + this.w / 2) / c));
    const j0 = Math.max(0, Math.floor(Math.min(...Y) / c)), j1 = Math.min(this.ny - 1, Math.ceil(Math.max(...Y) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i * c - this.w / 2 - T.x, y = j * c - T.y, u = ((x * T.a + y * T.b) / T.s) * T.m, v = (-x * T.b + y * T.a) / T.s;
      if (u >= b[0] && u <= b[2] && v >= b[1] && v <= b[3]) fn(u, v, j * this.nx + i);
    }
  }

  /** Lay a height `fn(u, v)` (NaN = nothing there): `op` max (default), over, add, or melt with the radius `r`. */
  lay(b, fn, op = 'max', r = 0.03) {
    const T = this.T, S = T.s * T.k, Z = this.z, R = r * S;
    this.each(b, (u, v, i) => {
      const h = fn(u, v, i);
      if (h !== h) return;
      if (op === 'add') { Z[i] += h * S; return; }
      const z = T.z + h * S, o = Z[i];
      if (op === 'over') Z[i] = z;
      else if (op === 'melt') { const q = R - Math.abs(z - o); Z[i] = Math.max(z, o) + (q > 0 ? (q * q) / (4 * R) : 0); }
      else if (z > o) Z[i] = z;
    });
    return this;
  }

  /** The cells inside a polygon of the place, as a set to draw on. */
  mask(P, grow = 0) {
    const M = new Uint8Array(this.z.length), b = box(P, grow);
    this.each(b, (u, v, i) => { if (inside(P, u, v) > -grow) M[i] = 1; });
    return M;
  }

  /** A slab with an outline: `h` thick, `round` = the width of its rounded edge; `swell` adds a dome over the whole. */
  slab(P, { h = 0.05, round = 0.012, swell = 0, reach = 0, op = 'max', r = 0.03 } = {}) {
    const R = reach || Math.min(...[2, 3].map((q) => (box(P)[q] - box(P)[q - 2]) / 2));
    return this.lay(box(P), (u, v) => {
      const d = inside(P, u, v);
      if (d < 0) return NaN;
      const e = d < round ? 1 - d / round : 0, t = Math.min(1, d / R);
      return h - round * (1 - Math.sqrt(1 - e * e)) + swell * Math.sqrt(1 - (1 - t) * (1 - t));
    }, op, r);
  }

  /** A round limb along points `[x, y, radius, height of its axis]`, half buried. */
  rod(P, { k = 1, n = 0, op = 'max', r = 0.03 } = {}) {
    const L = n === 1 ? P : spline(P.map((p) => [p[0], p[1], p[2], p[3] || 0]), n || (P.length - 1) * 14), m = L.length - 1, R = Math.max(...L.map((p) => p[2]));
    return this.lay([Math.min(...L.map((p) => p[0])) - R, Math.min(...L.map((p) => p[1])) - R, Math.max(...L.map((p) => p[0])) + R, Math.max(...L.map((p) => p[1])) + R], (u, v) => {
      let best = -Infinity;
      for (let i = 0; i < m; i++) {
        const a = L[i], q = L[i + 1], ex = q[0] - a[0], ey = q[1] - a[1], wx = u - a[0], wy = v - a[1];
        let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = wx - ex * t, dy = wy - ey * t, rr = a[2] + (q[2] - a[2]) * t, d = rr * rr - dx * dx - dy * dy;
        if (d > 0) { const h = a[3] + (q[3] - a[3]) * t + Math.sqrt(d) * k; if (h > best) best = h; }
      }
      return best > -Infinity ? best : NaN;
    }, op, r);
  }

  /** An egg: centre, radii, height. */
  egg(x, y, rx, ry, h, { z = 0, rot = 0, op = 'max', r = 0.03, p = 2 } = {}) {
    return this.place({ x, y, rot }, () => this.lay([-rx, -ry, rx, ry], (u, v) => { const q = 1 - (Math.abs(u) / rx) ** p - (Math.abs(v) / ry) ** p; return q > 0 ? z + h * Math.sqrt(q) : NaN; }, op, r));
  }

  /** The nearest point of a line for every cell within `reach`: calls `fn(distance, side, t 0..1, u, v, i)`. */
  along(L, reach, fn) {
    const m = L.length - 1, run = [0];
    for (let i = 1; i <= m; i++) run.push(run[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    this.each([Math.min(...L.map((p) => p[0])) - reach, Math.min(...L.map((p) => p[1])) - reach, Math.max(...L.map((p) => p[0])) + reach, Math.max(...L.map((p) => p[1])) + reach], (u, v, c) => {
      let best = reach * reach, at = 0, side = 1, seg = 0;
      for (let i = 0; i < m; i++) {
        const a = L[i], q = L[i + 1], ex = q[0] - a[0], ey = q[1] - a[1], wx = u - a[0], wy = v - a[1], l2 = ex * ex + ey * ey || 1e-12;
        let t = (wx * ex + wy * ey) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = wx - ex * t, dy = wy - ey * t, d = dx * dx + dy * dy;
        if (d < best) { best = d; at = run[i] + Math.sqrt(l2) * t; side = ex * wy - ey * wx > 0 ? 1 : -1; seg = i + t; }
      }
      if (best < reach * reach) fn(Math.sqrt(best), side, at / run[m], u, v, c, seg);
    });
  }

  /**
   * A fold: a crest along `P` = `[x, y, half width, height]`, a crease on both sides of it, dying out at its ends. `lean` -1..1
   * makes the side to the left (+) or right (-) of the line steep. `mask` keeps it on its cloth.
   */
  fold(P, { mask = null, lean = 0, ends = 0.14, crease = 0.28, w = 1, a = 1 } = {}) {
    const L = P.length > 2 ? spline(P, (P.length - 1) * 7) : P, S = this.T.s * this.T.k, Z = this.z, W = Math.max(...P.map((p) => p[2])) * w;
    this.along(L, W * 1.7, (d, side, t, u, v, c, seg) => {
      if (mask && !mask[c]) return;
      const i = Math.min(L.length - 2, Math.floor(seg)), f = seg - i, wd = (L[i][2] + (L[i + 1][2] - L[i][2]) * f) * w * (1 - lean * side * 0.45), h = (L[i][3] + (L[i + 1][3] - L[i][3]) * f) * a;
      const q = d / wd, e = Math.min(1, Math.min(t, 1 - t) / ends);
      let k = 0;
      if (q < 1) k = (1 - q * q) ** 1.4;
      else if (q < 1.7) k = -crease * Math.sin((Math.PI * (q - 1)) / 0.7);
      Z[c] += h * k * e * S;
    });
    return this;
  }
  folds(list, o = {}) { for (const l of list) this.fold(l.p || l, { ...o, ...(l.p ? l : {}) }); return this; }

  /** A groove along `P` = `[x, y]`, `w` half wide, `d` deep. */
  groove(P, w, d, { mask = null, n = 0 } = {}) {
    const L = n === 1 ? P : spline(P, n || (P.length - 1) * 6), S = this.T.s * this.T.k, Z = this.z;
    this.along(L, w, (q, side, t, u, v, c) => { if (!mask || mask[c]) Z[c] -= d * S * (1 - (q / w) ** 2); });
    return this;
  }

  /**
   * Pleats between two lines, from their first points to their last: `n` folds `amp` high (`[first, last]` along them), no two alike.
   * `base` lays a cloth of its own under them (its height as `fn(s, t)`), otherwise they are cut into what is there.
   */
  pleats(A, B, { n = 8, amp = 0.02, seed = 1, base = null, mask = null, op = 'max', split = 0.3, warp = 0.25, sharp = 1.5, bow = 0 } = {}) {
    const N = 48, M = 24, P = spline(A, N), Q = spline(B, N), Z = this.z, T = this.T, S = T.s * T.k, am = Array.isArray(amp) ? amp : [amp, amp], done = new Uint8Array(Z.length);
    const pt = (i, j) => { const t = j / M; return [P[i][0] + (Q[i][0] - P[i][0]) * t, P[i][1] + (Q[i][1] - P[i][1]) * t - bow * 4 * t * (1 - t)]; };
    const height = (s, t) => {
      const q = s * n + warp * Math.sin(s * 9 + seed * 2 + t * 2.2), i = Math.floor(q), f = q - i, k = 0.6 + 0.6 * hash(seed, i, 3);
      let h = 1 - Math.abs(2 * f - 1) ** sharp;
      if (hash(seed, i, 7) < split) { const g = (2 * f) % 1; h += (0.75 * (1 - Math.abs(2 * g - 1) ** sharp) + 0.2 - h) * smoothstep(0.3, 0.75, t); }
      return (am[0] + (am[1] - am[0]) * t) * k * h;
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
      for (const [p, q, r, st] of [[a, b, c, [[i, j], [i + 1, j], [i + 1, j + 1]]], [a, c, d, [[i, j], [i + 1, j + 1], [i, j + 1]]]]) {
        const den = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]);
        if (Math.abs(den) < 1e-12) continue;
        this.each([Math.min(p[0], q[0], r[0]), Math.min(p[1], q[1], r[1]), Math.max(p[0], q[0], r[0]), Math.max(p[1], q[1], r[1])], (u, v, cell) => {
          if (done[cell] || (mask && !mask[cell])) return;
          const l0 = ((q[1] - r[1]) * (u - r[0]) + (r[0] - q[0]) * (v - r[1])) / den, l1 = ((r[1] - p[1]) * (u - r[0]) + (p[0] - r[0]) * (v - r[1])) / den, l2 = 1 - l0 - l1;
          if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) return;
          done[cell] = 1;
          const t = (l0 * st[0][0] + l1 * st[1][0] + l2 * st[2][0]) / N, s = (l0 * st[0][1] + l1 * st[1][1] + l2 * st[2][1]) / M, h = height(s, t);
          if (!base) { Z[cell] += h * S; return; }
          const z = T.z + (base(s, t) + h) * S;
          if (op === 'over' || z > Z[cell]) Z[cell] = z;
        });
      }
    }
    return this;
  }

  /**
   * Press a field (scripts/horse-tamers/lib/sdf.js) into the board: seen from in front, its depth times `k`, its origin `z` over
   * the ground of the place; `R` turns it, `s` its size.
   */
  cast(field, { R = null, s = 1, k = 0.55, z = 0, op = 'max', r = 0.02, front = null } = {}) {
    const m = R || M3.ident(), b = field.b, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let c = 0; c < 8; c++) { const q = M3.apply(m, [b[c & 1 ? 3 : 0], b[c & 2 ? 4 : 1], b[c & 4 ? 5 : 2]]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); } }
    const top = front ?? hi[2], low = -z / (k * s) - 0.02;
    return this.lay([lo[0] * s, lo[1] * s, hi[0] * s, hi[1] * s], (u, v) => {
      const x = u / s, y = v / s;
      for (let w = top, i = 0; i < 90 && w > low; i++) {
        const d = field(m[0] * x + m[3] * y + m[6] * w, m[1] * x + m[4] * y + m[7] * w, m[2] * x + m[5] * y + m[8] * w);
        if (d < 8e-4) return z + w * k * s;
        w -= Math.max(d * 0.8, 6e-4);
      }
      return NaN;
    }, op, r);
  }

  /** Soften what is narrower than a cell. */
  smooth(times = 1) {
    const { nx, ny } = this;
    for (let q = 0; q < times; q++) {
      const Z = this.z, O = new Float32Array(Z.length);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        let s = 0, w = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= nx || y >= ny) continue; const k = (2 - Math.abs(a)) * (2 - Math.abs(b)); s += Z[y * nx + x] * k; w += k; }
        O[j * nx + i] = s / w;
      }
      this.z = O;
    }
    return this;
  }
}

/** The box of a list of points. */
export function box(P, pad = 0) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a - pad, b - pad, c + pad, d + pad]; }
