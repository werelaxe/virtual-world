/**
 * The skin of the sculpted horse (kit/horse/index.js): one indexed mesh that several lofted parts are stitched
 * into, so that the trunk, the neck, the head and the four legs shade as one carved form with no seam where a
 * leg leaves the body.
 *
 * - `Skin`: vertices with a posed and a rest position and a cavity value, triangles by index. Parts are added as
 *   grids of rings (`grid`); a grid can leave a hole (`skip`), whose boundary loop is then stitched to the first
 *   ring of a limb (`stitch`). All decisions about topology (what is cut out, which vertex meets which) are taken
 *   in the rest pose, so a pose never changes the triangle count or tears the skin.
 * - `emit`: smooth normals from the stitched mesh itself (angle-weighted face normals), written through the
 *   statue `Finish` of the figure kit, so that a bronze horse and its rider carry the same patina.
 *
 * Deterministic, DOM-free. Vector helpers come from the figure kit.
 */
import { add, sub, mul, madd, dot, cross, len, norm, lerp3, clamp, smooth, mix, DEG, TAU, perp, rotAxis, rotX, rotY, rotZ, mv, mm, prng, noise3, Finish } from '../figure/mesh.js';

export { add, sub, mul, madd, dot, cross, len, norm, lerp3, clamp, smooth, mix, DEG, TAU, perp, rotAxis, rotX, rotY, rotZ, mv, mm, prng, noise3, Finish };

export const IDENT3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Catmull-Rom through the values `v` (numbers) at the fractional index `u`. */
export function crAt(v, u) {
  const n = v.length;
  const k = Math.min(n - 2, Math.max(0, Math.floor(u)));
  const t = u - k;
  const p1 = v[k], p2 = v[k + 1];
  const p0 = k > 0 ? v[k - 1] : 2 * p1 - p2;
  const p3 = k + 2 < n ? v[k + 2] : 2 * p2 - p1;
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Piecewise-linear table lookup: `xs` ascending, `ys` the values. */
export function lin(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) {
      const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1e-9);
      return ys[i - 1] + (ys[i] - ys[i - 1]) * t;
    }
  }
  return ys[ys.length - 1];
}

/** Smooth (monotone cubic, Fritsch-Carlson) table lookup: no overshoot between the stations of a section table. */
export function mono(xs, ys, x) {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (i < n - 2 && x > xs[i + 1]) i++;
  const h = xs[i + 1] - xs[i];
  const d = (k) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  const slope = (k) => {
    if (k === 0) return d(0);
    if (k === n - 1) return d(n - 2);
    const a = d(k - 1), b = d(k);
    if (a * b <= 0) return 0;
    const w1 = 2 * (xs[k + 1] - xs[k]) + (xs[k] - xs[k - 1]), w2 = xs[k + 1] - xs[k] + 2 * (xs[k] - xs[k - 1]);
    return (w1 + w2) / (w1 / a + w2 / b);
  };
  const m0 = slope(i), m1 = slope(i + 1);
  const t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m1;
}

/** Catmull-Rom point on the chain `pts` (`[[x, y, z], ...]`) at `u` (0 .. pts.length - 1) and its unit tangent. */
export function chainAt(pts, u) {
  const n = pts.length;
  const k = Math.min(n - 2, Math.max(0, Math.floor(u)));
  const t = u - k;
  const p1 = pts[k], p2 = pts[k + 1];
  const p0 = k > 0 ? pts[k - 1] : sub(mul(p1, 2), p2);
  const p3 = k + 2 < n ? pts[k + 2] : sub(mul(p2, 2), p1);
  const t2 = t * t, t3 = t2 * t;
  const p = [0, 0, 0], d = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    p[i] = 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
    d[i] = 0.5 * (-p0[i] + p2[i] + 2 * (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t + 3 * (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t2);
  }
  return { p, t: norm(d, norm(sub(p2, p1))) };
}

/**
 * A point of a section between a top and a bottom: `a` = angle round the ring from the top (0) down the +x side
 * (π/2) to the bottom (π) and up the −x side. `w` = half width, `m` = how far down from the top the widest level
 * lies (0..1), `eu` / `el` = superellipse exponents of the upper and the lower half (2 = an ellipse, more = boxier,
 * less = a ridge or a keel). Returns `[x, v]`: `x` across, `v` 0 (bottom) .. 1 (top) between the two.
 */
export function sectionAt(a, w, m, eu, el) {
  const c = Math.cos(a), s = Math.sin(a);
  if (c >= 0) {
    const e = 2 / eu;
    return [Math.sign(s) * w * Math.pow(Math.abs(s), e), 1 - m + m * Math.pow(c, e)];
  }
  const e = 2 / el;
  return [Math.sign(s) * w * Math.pow(Math.abs(s), e), (1 - m) * (1 - Math.pow(-c, e))];
}

/** How far one loop may run ahead of the other in `Skin.stitch` before the shorter diagonal gives way (0..1). */
const STITCH_LIM = 0.5;

/** One stitched skin: rest positions with a part tag and two free numbers per vertex, triangles by index. */
export class Skin {
  constructor() {
    /** Rest positions (topology and weights are decided there). */
    this.P0 = [];
    /** Part of the body the vertex belongs to (the rig's constants). */
    this.part = [];
    /** Two numbers for the rig (weights of the head and of the jaw, an ear's side...). */
    this.a1 = [];
    this.a2 = [];
    this.cav = [];
    /** Flat list of vertex indices, three per triangle. */
    this.T = [];
  }

  /** Add a vertex: rest position, part, cavity 0..2, the two rig numbers. */
  vert(p0, part = 0, cav = 0, a1 = 0, a2 = 0) {
    this.P0.push(p0);
    this.part.push(part);
    this.cav.push(cav);
    this.a1.push(a1);
    this.a2.push(a2);
    return this.P0.length - 1;
  }

  tri(a, b, c) {
    if (a === b || b === c || a === c) return;
    this.T.push(a, b, c);
  }

  /**
   * Skin a grid of points `rows[i][j]` (rings when `closed`). A row whose points coincide is a pole (one vertex).
   * Options: `part`, `cav` (per point, or a number), `a1`, `a2` (numbers or `(i, j) => number`);
   * `first`: vertex indices to use for row 0 instead of new vertices (a hole's loop: the grid grows out of it);
   * `skip(i, j, c0)`: leave out the quad between rows i, i+1 and columns j, j+1 (`c0` = its centre);
   * `inside`: a point, or `(c0) => point`, that lies inside the solid near `c0`: the triangles are turned to face
   * away from it (without it the outside is on the side of `(dP/dcol) x (dP/drow)`, `flip` turns it over).
   * Returns `{ ids, holes }`: the vertex indices `ids[i][j]`, and the boundary loops of what was left out.
   */
  grid(rows, o = {}) {
    const R = rows.length, C = rows[0].length;
    const closed = o.closed !== false;
    const num = (f, i, j) => (typeof f === 'function' ? f(i, j) : f || 0);
    const ids = [];
    for (let i = 0; i < R; i++) {
      if (i === 0 && o.first) {
        ids.push(o.first.slice());
        continue;
      }
      const r = rows[i];
      let span = 0;
      for (let j = 1; j < C; j++) span = Math.max(span, Math.abs(r[j][0] - r[0][0]) + Math.abs(r[j][1] - r[0][1]) + Math.abs(r[j][2] - r[0][2]));
      const row = [];
      const cv = (j) => (Array.isArray(o.cav) ? o.cav[i][j] : num(o.cav, i, j));
      if (span < 1e-9) {
        const v = this.vert(r[0], o.part || 0, cv(0), num(o.a1, i, 0), num(o.a2, i, 0));
        for (let j = 0; j < C; j++) row.push(v);
      } else for (let j = 0; j < C; j++) row.push(this.vert(r[j], o.part || 0, cv(j), num(o.a1, i, j), num(o.a2, i, j)));
      ids.push(row);
    }
    const P0 = this.P0;
    const cols = closed ? C : C - 1;
    const skipped = new Set();
    const centre = (i, j) => {
      const jn = (j + 1) % C;
      const a = P0[ids[i][j]], b = P0[ids[i][jn]], c = P0[ids[i + 1][jn]], d = P0[ids[i + 1][j]];
      return [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
    };
    if (o.skip) {
      for (let i = 0; i + 1 < R; i++) for (let j = 0; j < cols; j++) if (o.skip(i, j, centre(i, j))) skipped.add(i * C + j);
    }
    const t0 = this.T.length;
    let facing = 0;
    for (let i = 0; i + 1 < R; i++) {
      for (let j = 0; j < cols; j++) {
        if (skipped.has(i * C + j)) continue;
        const jn = (j + 1) % C;
        const a = ids[i][j], b = ids[i][jn], c = ids[i + 1][jn], d = ids[i + 1][j];
        if (o.inside) {
          const c0 = centre(i, j);
          const q = typeof o.inside === 'function' ? o.inside(c0) : o.inside;
          const n = cross(sub(P0[c], P0[a]), sub(P0[d], P0[b]));
          facing += dot(n, sub(c0, q));
        }
        if (o.flip) {
          this.tri(a, c, b);
          this.tri(a, d, c);
        } else {
          this.tri(a, b, c);
          this.tri(a, c, d);
        }
      }
    }
    // a triangle (a, b, c) faces along (dP/dcol) x (dP/drow); the inside point settles which way is out
    if (o.inside && (o.flip ? -facing : facing) < 0) {
      const T = this.T;
      for (let t = t0; t < T.length; t += 3) {
        const x = T[t + 1];
        T[t + 1] = T[t + 2];
        T[t + 2] = x;
      }
    }
    // boundary edges of what was left out, chained into loops
    const holes = [];
    if (skipped.size) {
      const next = new Map();
      const has = (i, j) => i >= 0 && i + 1 < R && (closed || (j >= 0 && j < cols)) && skipped.has(i * C + (((j % C) + C) % C));
      for (const key of skipped) {
        const i = Math.floor(key / C), j = key % C;
        const jn = (j + 1) % C;
        const a = ids[i][j], b = ids[i][jn], c = ids[i + 1][jn], d = ids[i + 1][j];
        if (!has(i - 1, j)) next.set(a, b);
        if (!has(i, j + 1)) next.set(b, c);
        if (!has(i + 1, j)) next.set(c, d);
        if (!has(i, j - 1)) next.set(d, a);
      }
      const seen = new Set();
      for (const start of next.keys()) {
        if (seen.has(start)) continue;
        const loop = [];
        let v = start, guard = 0;
        while (v !== undefined && !seen.has(v) && guard++ < 10000) {
          seen.add(v);
          loop.push(v);
          v = next.get(v);
        }
        if (v === start && loop.length >= 3) holes.push(loop);
      }
      holes.sort((p, q) => q.length - p.length);
    }
    return { ids, holes };
  }

  /**
   * Join two closed loops of vertices with a band of triangles (the loops may differ in length). Both loops are
   * walked the same way round `axis` (a direction through the middle of the tube), starting where they are
   * nearest, advancing whichever is behind. `inside`: a point inside the tube; the band faces away from it.
   */
  stitch(loopA, loopB, inside, axis, lim = STITCH_LIM) {
    const P0 = this.P0;
    const turn = (loop) => {
      let s = 0;
      for (let i = 0; i < loop.length; i++) {
        const p = sub(P0[loop[i]], inside), q = sub(P0[loop[(i + 1) % loop.length]], inside);
        s += dot(cross(p, q), axis);
      }
      return s;
    };
    const A = loopA.slice();
    let B = loopB.slice();
    if (turn(A) * turn(B) < 0) B.reverse();
    let best = 0, bd = Infinity;
    for (let j = 0; j < B.length; j++) {
      const d = len(sub(P0[B[j]], P0[A[0]]));
      if (d < bd) {
        bd = d;
        best = j;
      }
    }
    B = B.slice(best).concat(B.slice(0, best));
    const n = A.length, m = B.length;
    const tris = [];
    let i = 0, j = 0;
    while (i < n || j < m) {
      const a = A[i % n], b = B[j % m];
      let stepA;
      if (i >= n) stepA = false;
      else if (j >= m) stepA = true;
      else {
        // the shorter diagonal, unless one loop would run far ahead of the other
        const fa = (i + 1) / n, fb = (j + 1) / m;
        if (Math.abs(fa - fb) > lim) stepA = fa < fb;
        else stepA = len(sub(P0[A[(i + 1) % n]], P0[b])) <= len(sub(P0[a], P0[B[(j + 1) % m]]));
      }
      if (stepA) {
        tris.push([a, A[(i + 1) % n], b]);
        i++;
      } else {
        tris.push([a, B[(j + 1) % m], b]);
        j++;
      }
    }
    let s = 0;
    for (const [a, b, c] of tris) {
      const nrm = cross(sub(P0[b], P0[a]), sub(P0[c], P0[a]));
      const cen = [(P0[a][0] + P0[b][0] + P0[c][0]) / 3 - inside[0], (P0[a][1] + P0[b][1] + P0[c][1]) / 3 - inside[1], (P0[a][2] + P0[b][2] + P0[c][2]) / 3 - inside[2]];
      s += dot(nrm, cen);
    }
    for (const [a, b, c] of tris) s >= 0 ? this.tri(a, b, c) : this.tri(a, c, b);
  }

  /** Close a loop with a fan to a new centre vertex, facing `dir`; own vertices, so its edge stays sharp. */
  cap(loop, dir, part = 0, cav = 0) {
    const P0 = this.P0;
    const c0 = [0, 0, 0];
    for (const v of loop) for (let k = 0; k < 3; k++) c0[k] += P0[v][k] / loop.length;
    const own = loop.map((v) => this.vert(P0[v], part, cav, this.a1[v], this.a2[v]));
    const mid = this.vert(c0, part, cav, this.a1[loop[0]], this.a2[loop[0]]);
    let s = 0;
    for (let j = 0; j < own.length; j++) s += dot(cross(sub(P0[loop[j]], c0), sub(P0[loop[(j + 1) % own.length]], c0)), dir);
    for (let j = 0; j < own.length; j++) {
      const a = own[j], b = own[(j + 1) % own.length];
      if (s >= 0) this.tri(mid, a, b);
      else this.tri(mid, b, a);
    }
    return mid;
  }

  /** Signed volume of the mesh over the positions `P` (positive when the triangles face outwards). */
  volume(P = this.P0) {
    let v = 0;
    const T = this.T;
    for (let t = 0; t < T.length; t += 3) v += dot(P[T[t]], cross(P[T[t + 1]], P[T[t + 2]]));
    return v / 6;
  }

  /** Smooth normals (angle-weighted) over the positions `P`, an array per vertex; unused vertices get null. */
  normals(P = this.P0) {
    const T = this.T;
    const N = new Array(P.length).fill(null);
    for (let t = 0; t < T.length; t += 3) {
      const ia = T[t], ib = T[t + 1], ic = T[t + 2];
      const a = P[ia], b = P[ib], c = P[ic];
      const fn = cross(sub(b, a), sub(c, a));
      const fl = len(fn);
      if (!(fl > 1e-16)) continue;
      const n = [fn[0] / fl, fn[1] / fl, fn[2] / fl];
      const ang = (p, q, r) => {
        const u = sub(q, p), v = sub(r, p);
        const lu = len(u), lv = len(v);
        if (lu < 1e-12 || lv < 1e-12) return 0;
        return Math.acos(clamp(dot(u, v) / (lu * lv), -1, 1));
      };
      const w = [ang(a, b, c), ang(b, c, a), ang(c, a, b)];
      const idx = [ia, ib, ic];
      for (let k = 0; k < 3; k++) {
        const v = idx[k];
        if (!N[v]) N[v] = [0, 0, 0];
        N[v][0] += n[0] * w[k];
        N[v][1] += n[1] * w[k];
        N[v][2] += n[2] * w[k];
      }
    }
    for (let v = 0; v < N.length; v++) {
      if (!N[v]) continue;
      const l = len(N[v]);
      N[v] = l > 1e-9 ? [N[v][0] / l, N[v][1] / l, N[v][2] / l] : [0, 1, 0];
    }
    return N;
  }

  /**
   * Write the skin into the Geo through the statue finish: positions `P` (one per vertex) times `scale`, smooth
   * normals from `P`. Only the vertices that triangles use are written.
   */
  emit(g, F, P = this.P0, scale = 1) {
    const N = this.normals(P);
    const map = new Int32Array(P.length).fill(-1);
    const T = this.T;
    for (let t = 0; t < T.length; t++) {
      const v = T[t];
      if (map[v] < 0) {
        const p = P[v];
        map[v] = F.vert([p[0] * scale, p[1] * scale, p[2] * scale], N[v] || [0, 1, 0], this.cav[v]);
      }
    }
    for (let t = 0; t < T.length; t += 3) g.tri(map[T[t]], map[T[t + 1]], map[T[t + 2]]);
  }
}

/**
 * Rings of a tube along the joint chain `pts`, smoothed through the joints. `at` lists the stations
 * `[u, rx, rz, off?, bulge?, lobes?]` as in the figure kit's `tube`: `u` along the chain (1 = the second joint),
 * `rx` the half width across, `rz` the half depth towards `ref` (the front of the limb), `off` shifts the centre
 * towards `ref`, `bulge` (`[angleDeg, amount, width]`) a bump at that angle round the ring (0 = towards `ref`,
 * 90 = towards `ref x tangent`... the side), `lobes` (`{ n, a, ph }`) ripples the ring. `e` = superellipse
 * exponent of the section (2 round; more = squarer, for cannon bones with their tendons).
 * Returns the rings as points (no vertices are made): `rows[i][j]`, `j` turning from `ref` towards the side.
 */
export function tubeRings(pts, at, o = {}) {
  const seg = Math.max(3, o.seg | 0 || 6);
  const ref0 = o.ref || [0, 0, 1];
  const rows = [];
  for (const st of at) {
    const e = chainAt(pts, st[0]);
    const t = o.tanAt ? o.tanAt(st[0], e.t) : e.t;
    const B = perp(o.refAt ? o.refAt(st[0]) : ref0, t);
    const A = cross(t, B);
    const c = madd(e.p, B, st[3] || 0);
    const ex = 2 / (st[6] || o.e || 2);
    const ring = [];
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU + (o.phase || 0);
      let rx = st[1], rz = st[2];
      const lobes = st[5];
      if (lobes && (rx > 0 || rz > 0)) {
        const f = 1 + lobes.a * Math.cos(lobes.n * a + (lobes.ph || 0));
        rx *= f;
        rz *= f;
      }
      const bulges = st[4] ? (Array.isArray(st[4][0]) ? st[4] : [st[4]]) : null;
      if (bulges && (rx > 0 || rz > 0)) {
        for (const bg of bulges) {
          const d = Math.abs(((a / DEG - bg[0] + 540) % 360) - 180);
          const w = bg[2] || 50;
          const b = d < w ? bg[1] * (0.5 + 0.5 * Math.cos((Math.PI * d) / w)) : 0;
          rx += b;
          rz += b;
        }
      }
      const sa = Math.sin(a), ca = Math.cos(a);
      const px = Math.sign(sa) * Math.pow(Math.abs(sa), ex), pz = Math.sign(ca) * Math.pow(Math.abs(ca), ex);
      ring.push(madd(madd(c, A, rx * px), B, rz * pz));
    }
    rows.push(ring);
  }
  return rows;
}

/** A pole row for `Skin.grid`: `seg` copies of one point. */
export function poleRow(p, seg) {
  const r = [];
  for (let j = 0; j < seg; j++) r.push(p);
  return r;
}
